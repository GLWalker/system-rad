<?php
declare(strict_types=1);
namespace SystemRad;
use SystemRad\PositionStore as Store;
defined('ABSPATH') || exit;

final class PositionManager {
    const SLUG='sr-positioning';
    static function register(): void {
        add_action('admin_menu',[self::class,'menu']);
        add_action('wp_ajax_sr_position',[self::class,'ajax']);
        add_action('template_redirect',[self::class,'preview']);
    }
    static function menu(): void {
        $hook=add_menu_page('Positioning Manager','System Rad','manage_options',self::SLUG,[self::class,'page'],'dashicons-location');
        add_submenu_page(self::SLUG,'Positioning Manager','Positioning Manager','manage_options',self::SLUG,[self::class,'page']);
        add_action('load-'.$hook,static function(){
            wp_enqueue_media();
            $base=plugins_url('blocks/positioning-laboratory/',dirname(__DIR__).'/system-rad.php');
            wp_enqueue_style('sr-manager',$base.'manager.css',[],'1.3');
            wp_enqueue_script_module('sr-manager',$base.'manager.js',[],'1.12');
        });
    }
    static function page(): void {
        if (!class_exists(\ZipArchive::class)) {
            echo '<div class="notice notice-warning"><p>Enable the PHP zip extension (ZipArchive) on the web server for package imports, exports and default restoration backups. Editing and legacy JSON import remain available.</p></div>';
        }
        echo '<div class="wrap" id="sr-manager" data-token="'.esc_attr(wp_create_nonce('sr_position')).'"><h1>Positioning Manager</h1><p role="status" id="sr-message">Loading projections…</p><div id="sr-editor"></div></div>';
    }
    static function preview(): void {
        if (!isset($_GET['sr_preview'])) return;
        nocache_headers();
        $id=sanitize_key($_GET['sr_preview']);
        if (!current_user_can('manage_options') || !wp_verify_nonce($_GET['_wpnonce']??'','sr_preview_'.$id)) wp_die('Private preview',403);
        $row=Store::get(strtoupper($id),(int)($_GET['revision']??0));
        if (!$row) wp_die('Unknown revision');
        add_filter('the_content',static function($content)use($row){
            if (!in_the_loop() || !is_main_query()) return $content;
            return PositioningLaboratoryModule::preview($row['projection'],$row['record']);
        },8);
    }
    static function ajax(): void {
        check_ajax_referer('sr_position','token');
        if (!current_user_can('manage_options')) wp_send_json_error('Administrator required',403);
        try {
            $a=json_decode(wp_unslash($_POST['request']??''),true,64,JSON_THROW_ON_ERROR);
            wp_send_json_success(self::dispatch($a));
        } catch (\DomainException $e) { wp_send_json_error($e->getMessage(),400); }
        catch (\Throwable $e) { wp_send_json_error('Invalid request or incomplete file. Check the data and try again.',400); }
    }
    private static function restoreDefaults(?string $id,array $bases,bool $publish=false): int {
        global $wpdb;
        $defaults=Store::seed();
        if ($id!==null) {
            Store::check(isset($defaults[$id]),'This projection has no bundled defaults.');
            $defaults=[$id=>$defaults[$id]];
        }
        Store::check($defaults && count($bases)===count($defaults),'Refresh the projection list before restoring.');
        Store::check($wpdb->query('START TRANSACTION')!==false,'Cannot start restore.');
        try {
            foreach ($defaults as $key=>$record) {
                Store::check(isset($bases[$key]) && is_int($bases[$key]) && $bases[$key]>0,'Missing revision for '.$key);
                $current=Store::get($key);
                Store::check($current && $current['rev']===$bases[$key],"$key changed. Refresh before restoring.");
                // Private evidence stays local. Older setup metadata remains available in revision history.
                $record+=array_intersect_key($current['record'],array_flip(['audit','evidence']));
                $rev=Store::append($key,$bases[$key],$publish?'published':'draft',$record);
                $saved=Store::get($key,$rev);
                Store::check($saved && $saved['record']===$record,"Restore readback failed for $key.");
            }
            Store::check($wpdb->query('COMMIT')!==false,'Restore failed.');
        } catch (\Throwable $e) { $wpdb->query('ROLLBACK'); throw $e; }
        return count($defaults);
    }
    private static function instructionRows(string $projection,$item,array $old,bool $tech): array {
        Store::check(is_object($item)&&is_object($item->reference??null)&&is_object($item->reference->facts??null),'Expected reference.facts object.');
        Store::keys((array)$item,'title reference provenance');
        Store::keys((array)$item->reference,$tech?'facts charts':'facts variants');
        if (property_exists($item->reference,'variants')) {
            Store::check(is_object($item->reference->variants)&&!(array)$item->reference->variants,'Omit illustration overrides or use an empty object.');
        }
        if (property_exists($item,'provenance')) {
            Store::check(is_object($item->provenance)&&is_array($item->provenance->sources??null),'Expected provenance.sources array.');
        }
        Store::check($old['stage']!=='archived',"$projection is archived.");
        $record=$old['record'];
        if (property_exists($item,'title')) {
            Store::check(is_string($item->title)&&strcasecmp(trim($item->title),trim($record['title']))===0,"$projection title mismatch.");
        }
        $allowed=explode(' ','purpose safety patient part aid rotation target beam field motion marker detail cautions profile coverage orientation top bottom left right overlap clear joints anatomy alignment check notes');
        $technical=explode(' ',PositionTechnical::FIELDS);
        $rows=$changes=[];
        if ($tech) {
            $charts=json_decode(json_encode($item->reference->charts??[]),true);
            Store::check(is_array($charts),'Expected charts object.');
            PositionTechnical::validate($charts,$record['images']);
            foreach ($charts as $cid=>$parts) {
                $key='chart/'.$cid;
                $before=$record['reference']['charts'][$cid]??[];
                $duplicate=!$before&&in_array($parts,$record['reference']['charts']??[]);
                $status=$duplicate||$before==$parts?'Unchanged':($before?'Replace':'Changed');
                $rows[]=compact('key','before','parts','status')+['overrides'=>[]];
                if ($status!=='Unchanged') $changes[$key]=$parts;
            }
        }
        foreach ($item->reference->facts as $key=>$parts) {
            Store::check(!$tech||in_array($key,$technical,true)||$key==='notes','Expected technical fields or review notes.');
            Store::check(in_array($key,$allowed,true)||in_array($key,$technical,true),"Unsupported instruction field: $key");
            Store::check(is_array($parts)&&count($parts)<=32,"$key requires an array of up to 32 parts.");
            foreach ($parts as $n=>$part) {
                if (is_string($part)) continue;
                Store::check(is_object($part),"$key requires plain text or a measurement.");
                $m=(array)$part;
                Store::keys($m,'unit value max width2 axis');
                Store::check(!in_array(null,$m,true)&&!isset($m['max'],$m['width2'])&&
                    (!isset($m['axis'])||PositioningLaboratoryModule::text($m['axis'])),"Invalid $key measurement.");
                $parts[$n]=$m;
            }
            Store::check(PositioningLaboratoryModule::fact($parts)!=='',"Invalid $key. Check units, ranges and the 500-byte plain text limit.");
            $before=$record['reference']['facts'][$key]??[];
            $status=!$tech&&in_array($key,$technical,true)?'Protected':($before==$parts?'Unchanged':($tech&&$before?'Replace':'Changed'));
            $overrides=[];
            foreach ($record['reference']['variants']??[] as $id=>$variant) {
                if (isset($variant['facts'][$key])) $overrides[]=$id;
            }
            $rows[]=compact('key','before','parts','status','overrides');
            if (in_array($status,['Changed','Replace'],true)) $changes[$key]=$parts;
        }
        Store::check($rows,'No instructions supplied.');
        return ['rows'=>$rows,'changes'=>$changes,'base'=>$old['rev'],'title'=>$record['title']];
    }

    private static function instructions(array $a): array {
        global $wpdb;
        $tech=$a['op']==='technical-import';
        $schema=$tech?'wsfive.positioning.technical':'wsfive.positioning.instructions';
        $files=$a['files']??[];
        Store::check(is_array($files)&&count($files)>=1&&count($files)<=2,'Choose one or two WS04 files.');
        $items=$hashes=[];
        foreach ($files as $raw) {
            Store::check(is_string($raw)&&strlen($raw)<=131072,'Each JSON file must be at most 128 KiB.');
            $doc=json_decode($raw,false,16);
            Store::check(is_object($doc)&&($doc->schema??null)===$schema&&
                ($doc->version??null)===1&&PositioningLaboratoryModule::text($doc->producer??null),"Expected $schema version 1.");
            Store::keys((array)$doc,'schema version producer records');
            Store::check(is_object($doc->records??null)&&(array)$doc->records,'Expected projection records.');
            $hashes[]=hash('sha256',$raw);
            foreach ($doc->records as $id=>$item) {
                Store::check(preg_match('/^[A-Z]{1,20}[0-9]{1,24}$/D',$id),'Invalid projection ID.');
                Store::check(!array_key_exists($id,$items),"Duplicate projection $id.");
                $items[$id]=$item;
            }
        }
        $old=Store::latest(false,array_keys($items));
        $preview=$changes=$bases=[];
        foreach ($items as $id=>$item) {
            Store::check(isset($old[$id]),"Unknown projection $id.");
            $entry=self::instructionRows($id,$item,$old[$id],$tech);
            $changes[$id]=$entry['changes'];
            unset($entry['changes']);
            $bases[$id]=$entry['base'];
            $preview[$id]=$entry;
        }
        $action='sr_instructions_'.hash('sha256',json_encode([$hashes,$bases]));
        if (!array_key_exists('selected',$a)) return ['proof'=>wp_create_nonce($action),'records'=>$preview];
        Store::check(is_string($a['proof']??null)&&wp_verify_nonce($a['proof'],$action),'File or revision changed. Preview again.');
        Store::check(is_array($a['selected'])&&$a['selected'],'Choose changed instructions.');
        $writes=$receipt=[];
        foreach ($a['selected'] as $id=>$keys) {
            Store::check(isset($changes[$id])&&is_array($keys)&&$keys,'Invalid selection.');
            $applied=[];
            foreach ($keys as $key) {
                Store::check(is_string($key)&&isset($changes[$id][$key])&&!isset($applied[$key]),'Choose only changed, unprotected fields.');
                $applied[$key]=$changes[$id][$key];
            }
            $r=$old[$id]['record'];
            foreach ($applied as $key=>$value) {
                if (str_starts_with($key,'chart/')) $r['reference']['charts'][substr($key,6)]=$value;
                else $r['reference']['facts'][$key]=$value;
            }
            Store::validate($id,$r,true);
            $writes[$id]=$r;
        }
        Store::check(false!==$wpdb->query('START TRANSACTION'),'Cannot start import.');
        try {
            foreach ($writes as $id=>$r) {
                $rev=Store::append($id,$bases[$id],'draft',$r);
                $receipt[$id]=['base'=>$bases[$id],'draft'=>$rev,'fields'=>$a['selected'][$id]];
            }
            $saved=Store::latest(false,array_keys($writes));
            foreach ($writes as $id=>$r) {
                Store::check($saved[$id]['stage']==='draft'&&$saved[$id]['record']===json_decode(json_encode($r,JSON_THROW_ON_ERROR),true),"$id readback failed.");
            }
            Store::check(false!==$wpdb->query('COMMIT'),'Cannot commit drafts.');
        } catch (\Throwable $e) { $wpdb->query('ROLLBACK'); throw $e; }
        return ['sha256'=>$hashes,'records'=>$receipt];
    }
    static function dispatch(array $a) {
        $op=$a['op'];
        $id=$a['id']??'';
        if (in_array($op,['defaults','defaults-all','defaults-publish'],true)) {
            Store::check(current_user_can('manage_options') && ($a['confirmed']??false)===true,'Confirm the restore first.');
            return self::restoreDefaults($op==='defaults'?$id:null,$a['bases'],$op==='defaults-publish');
        }
        if ($op==='instructions'||$op==='technical-import') return self::instructions($a);
        if ($op==='choices') {
            $used=[];
            foreach (Store::latest() as $key=>$item) {
                $r=$item['record'];
                $used[]=['id'=>$key,'title'=>$r['title'],'division'=>$r['division'],'region'=>$r['region'],'sort'=>$r['sort']];
            }
            return ['catalog'=>Store::CATALOG,'used'=>$used,'licenses'=>Store::licenses()];
        }
        if ($op==='list') {
            $list=[];
            $defaults=Store::seed();
            foreach (Store::latest() as $key=>$v) {
                $r=$v['record'];
                $list[]=['id'=>$key,'defaultBase'=>isset($defaults[$key])?$v['rev']:null,'stage'=>$v['stage'],'title'=>$r['title'],'region'=>$r['region'],'division'=>$r['division'],'sort'=>$r['sort'],'images'=>count($r['images']),'films'=>count(Store::films($r['reference'])),'pending'=>count(array_diff(array_column($r['audit']['slots']??[],'id'),array_column($r['images'],'id')))];
            }
            return $list;
        }
        if ($op==='export') PositionPackage::download($a['type']);
        if ($op==='import') return PositionPackage::load($a,$_FILES['package']['tmp_name']);
        if ($op==='slot') {
            $slots=Store::get($id)['record']['audit']['slots']??[];
            $slot=array_column($slots,null,'id')[$a['slot']]??null;
            Store::check(!empty($slot['art']),'Select artwork in the Media Library');
            $image=$slot['art']+['id'=>$slot['id'],'status'=>'approved','caption'=>$slot['caption']??$id,'alt'=>$slot['alt']??$id,'overlayHash'=>$slot['art']['sha256'],'layers'=>['shade'=>45],'portable'=>false];
            Store::check(Store::mediaAllowed($image['sha256']),'Private source');
            $asset=PositioningLaboratoryModule::asset($image);
            Store::check($asset,'Bundled frame unavailable. Use the Media Library.');
            return ['image'=>$image,'url'=>$asset['url']];
        }
        if ($op==='media') {
            Store::check(current_user_can('upload_files'),'Upload permission required');
            return PositionPackage::media($a);
        }
        Store::check(preg_match('/^[A-Z]{1,20}[0-9]{1,24}$/D',$id),'ID requires uppercase letters then digits');
        $old=Store::get($id);
        if ($op==='technique') {
            $record=$a['record'];
            $warnings=[];
            PositionPublication::qualified($id,$record,$a['scope']??'',$warnings);
            return $warnings;
        }
        if ($op==='preview') {
            Store::check($old,'Save the draft first');
            $page=get_page_by_path('positioning-laboratory-review')?:get_pages(['number'=>1,'post_status'=>'publish'])[0]??null;
            Store::check($page,'Preview requires a published Page');
            return add_query_arg(['sr_preview'=>$id,'revision'=>$old['rev'],'_wpnonce'=>wp_create_nonce('sr_preview_'.strtolower($id))],get_permalink($page));
        }
        if ($op==='open') {
            $item=isset($a['rev'])?Store::get($id,(int)$a['rev']):$old;
            Store::check($item,'No such revision');
            $r=$item['record'];
            $item['hasDefaults']=isset(Store::seed()[$id]);
            $item['history']=Store::history($id);
            $item['published']=Store::latest(true)[$id]['rev']??null;
            foreach (['positioning'=>$r['images'],'radiographs'=>Store::films($r['reference'])] as $kind=>$items) {
                foreach ($items as $i) {
                    $item['permissions'][$i['id']]=[Store::mediaDecision($i,$kind==='radiographs'),Store::mediaDecision($i,$kind==='radiographs',true)];
                    $item['urls'][$i['id']]=PositioningLaboratoryModule::asset(array_replace($i,['caption'=>'Check','alt'=>'Check']),Store::ROOT.$kind.'/')['url']??'';
                }
            }
            return $item;
        }
        Store::check(in_array($op,['draft','published','archived','restore'],true),'Unknown action');
        $record=$a['record']??[];
        if (!$old && in_array($op,['draft','published'],true)) {
            $prefix=rtrim($id,'0123456789');
            Store::check(isset(Store::CATALOG[$prefix]) && Store::CATALOG[$prefix][0]===($record['division']??null),'Use the suggested division prefix for new methods');
        }
        if ($op==='restore') {
            $record=Store::get($id,(int)$a['rev'])['record']??[];
            $op='draft';
        } elseif ($op==='archived') {
            $record=$old['record']??[];
        } else {
            unset($record['audit']);
            if (isset($old['record']['audit'])) $record['audit']=$old['record']['audit'];
        }
        if ($op==='published') return PositionPublication::publish($id,$a['base'],$record);
        return Store::append($id,$a['base'],$op,$record);
    }
}

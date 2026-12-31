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
            wp_enqueue_style('sr-manager',$base.'manager.css',[],'1.2');
            wp_enqueue_script_module('sr-manager',$base.'manager.js',[],'1.5');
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
    private static function restoreDefaults(?string $id,array $bases): int {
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
                // The original installation also captured private Desk and evidence metadata.
                $original=Store::get($key,1);
                Store::check($original && $original['stage']==='published',"Missing original revision for $key.");
                $record+=array_intersect_key($original['record'],array_flip(['audit','desk','evidence']));
                Store::append($key,$bases[$key],'draft',$record);
            }
            Store::check($wpdb->query('COMMIT')!==false,'Restore failed.');
        } catch (\Throwable $e) { $wpdb->query('ROLLBACK'); throw $e; }
        return count($defaults);
    }
    static function dispatch(array $a) {
        $op=$a['op'];
        $id=$a['id']??'';
        if ($op==='defaults' || $op==='defaults-all') {
            Store::check(current_user_can('manage_options') && ($a['confirmed']??false)===true,'Confirm the restore first.');
            return self::restoreDefaults($op==='defaults-all'?null:$id,$a['bases']);
        }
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
            PositionPublication::retain($id,$record,Store::latest(true)[$id]['record']??null);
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

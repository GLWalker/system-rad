<?php
declare(strict_types=1);
namespace SystemRad;
use SystemRad\PositionStore as Store;
use SystemRad\PositioningLaboratoryModule as Lab;
defined('ABSPATH') || exit;

final class PositionPackage {
    const SEED='blocks/positioning-laboratory/seed.json';
    const FOLDERS=['Upper Extremity'=>'01-upper-extremity','Humerus & Shoulder'=>'02-humerus-shoulder','Lower Extremity'=>'03-lower-extremity'];
    private static function dimensions(string $path): array {
        $size=wp_getimagesize($path);
        Store::check($size && $size[0]*$size[1]<=50000000 && in_array($size['mime'],['image/jpeg','image/png','image/webp'],true),'Use an upright JPEG, PNG or WebP under 50 MP');
        $editor=wp_get_image_editor($path);
        Store::check(!is_wp_error($editor),'Image cannot be decoded');
        if ($size['mime']==='image/jpeg' && function_exists('exif_read_data')) {
            $info=@exif_read_data($path);
            Store::check((int)($info['Orientation']??1)===1,'Normalize image orientation before attaching');
        }
        return $size;
    }
    private static function install(string $file,string $kind,string $path): void {
        $root=wp_get_upload_dir()['basedir'];
        $dest=$root.'/system-rad/'.$kind.'/'.$path;
        Store::check(preg_match('~^(?:[a-z0-9_-]+/)+[a-z0-9_.-]+\.(jpe?g|png|webp)$~iD',$path) && !str_contains($path,'..'),'Unsafe asset path');
        Store::check(wp_mkdir_p(dirname($dest)) && realpath(dirname($dest))===dirname($dest),'Invalid managed directory');
        if (!file_exists($dest)) {
            $stream=fopen($dest,'xb');
            Store::check($stream,'Cannot reserve managed asset');
            try { fwrite($stream,file_get_contents($file)); } finally { fclose($stream); }
        }
        Store::check(realpath($dest)===$dest && hash_file('sha256',$dest)===hash_file('sha256',$file),'Managed image collision');
    }
    static function media(array $a): array {
        $kind=$a['kind'];
        $id=$a['id'];
        $r=Store::get($id)['record']??null;
        Store::check($r && in_array($kind,['positioning','radiographs'],true) && preg_match('/^[A-Z]+[0-9]+$/D',$id),'Save method before attaching');
        $folder=self::FOLDERS[$r['division']]??sanitize_title($r['division']);
        $results=[];
        foreach ($a['attachments'] as $aid) {
            Store::check(current_user_can('edit_post',$aid) && wp_attachment_is_image($aid),'Cannot use attachment');
            $file=get_attached_file($aid,true);
            Store::check($file && realpath($file)===$file && str_starts_with($file,wp_get_upload_dir()['basedir'].'/'),'Use a local attachment');
            $size=self::dimensions($file);
            $checked=wp_check_filetype_and_ext($file,basename($file));
            Store::check($checked['type']===$size['mime'],'Image type mismatch');
            $hash=hash_file('sha256',$file);
            $libraryOnly=!Store::mediaAllowed($hash);
            $path=$folder.'/'.$id.'/'.$hash.'.'.$checked['ext'];
            if (!$libraryOnly) self::install($file,$kind,$path);
            $title=sanitize_text_field(get_the_title($aid))?:$id;
            $image=['id'=>$id.'-'.wp_generate_uuid4(),'path'=>$path,'attachment'=>$aid,'managed'=>true,'width'=>$size[0],'height'=>$size[1],'orientation'=>1,'sha256'=>$hash,'caption'=>$title,'alt'=>sanitize_text_field(get_post_meta($aid,'_wp_attachment_image_alt',true))?:$title,'status'=>'approved'];
            if ($libraryOnly) $image['libraryOnly']=true;
            if ($kind==='positioning') $image+=['overlayHash'=>$hash,'layers'=>['shade'=>45]];
            $results[]=['image'=>$image,'url'=>Lab::asset($image,Store::ROOT.$kind.'/')['url']];
        }
        return $results;
    }
    private static function file(array $i,string $kind): string {
        if (!empty($i['libraryOnly'])) return get_attached_file((int)$i['attachment'],true);
        return (!empty($i['managed'])?wp_get_upload_dir()['basedir'].'/system-rad/':dirname(__DIR__).'/'.Store::ROOT).$kind.'/'.$i['path'];
    }
    private static function clean(array $r): array {
        $r=array_intersect_key($r,array_flip(['title','division','region','sort','method','initial','images','reference']));
        $r['reference']=array_intersect_key($r['reference'],array_flip(['facts','variants','chart','charts','films','radiograph']));
        return $r;
    }
    private static function map(array &$r,callable $fn): void {
        foreach (['positioning'=>$r['images'],'radiographs'=>Store::films($r['reference'])] as $kind=>$items) {
            $kept=[];
            foreach ($items as $image) {
                $next=$fn($image,$kind);
                if ($next) $kept[]=$next;
                elseif ($kind==='positioning') {
                    unset($r['reference']['variants'][$image['id']]);
                    if (($r['initial']??null)===$image['id']) unset($r['initial']);
                }
            }
            if ($kind==='positioning') $r['images']=$kept;
            elseif (isset($r['reference']['films'])) $r['reference']['films']=$kept;
            elseif ($kept) $r['reference']['radiograph']=$kept[0];
            else unset($r['reference']['radiograph']);
        }
    }
    static function build(string $path,bool $private): void {
        global $wpdb;
        Store::check(class_exists(\ZipArchive::class),'Enable the PHP zip extension (ZipArchive) on the web server to use ZIP packages.');
        $zip=new \ZipArchive();
        Store::check($zip->open($path,\ZipArchive::CREATE|\ZipArchive::OVERWRITE)===true,'ZIP unavailable');
        $ledger=['schema'=>1,'type'=>$private?'private':'portable','hashes'=>[],'excluded'=>['Private review files, comparison photographs and unassociated media remain external.']];
        $records=[];
        $add=static function($name,$file,$hash)use($zip,&$ledger){
            if (isset($ledger['hashes'][$name])) {
                Store::check($ledger['hashes'][$name]===$hash,'Asset collision');
                return;
            }
            Store::check($zip->addFile($file,$name),'Cannot add media');
            $ledger['hashes'][$name]=$hash;
        };
        $items=$private?array_map([Store::class,'decode'],$wpdb->get_results('SELECT * FROM '.Store::table().' ORDER BY projection,rev',ARRAY_A)):Store::latest(true);
        foreach ($items as $item) {
            $id=$item['projection'];
            $r=$item['record'];
            if ($private) $records[]=$item;
            else {
                if (($r['evidence']['status']??'')==='restricted') {
                    $ledger['excluded'][]=$id.' restricted';
                    continue;
                }
                if (($r['audit']['images'][0]['status']??'')==='Private R9') $ledger['excluded'][]=$id.' private comparison';
                $warnings=[];
                $r=self::clean(PositionPublication::resolve($id,$r,false,$warnings,true));
                foreach ($warnings as $note) $ledger['excluded'][]=($note['media']??$id).' '.$note['message'];
            }
            self::map($r,static function($i,$kind)use(&$ledger,$add,$private,&$r){
                if ($private && !empty($i['libraryOnly'])) {
                    $ledger['excluded'][]=$i['id'].' retained by reference in the original Media Library';
                    return null;
                }
                if (!Lab::asset(array_replace($i,['caption'=>'Check','alt'=>'Check']),Store::ROOT.$kind.'/')) {
                    Store::check($private,'Missing published media');
                    $ledger['excluded'][]=$i['id'].' restore original media separately';
                    return null;
                }
                $name=Store::ROOT.$kind.'/'.$i['path'];
                $add($name,self::file($i,$kind),$i['sha256']);
                if (isset($i['thumbnail']) && preg_match('/^[a-f0-9]{64}$/D',$i['thumbnail'])) {
                    $tn=Store::ROOT.'positioning/thumbnails/'.$i['thumbnail'].'.jpg';
                    $file=dirname(__DIR__).'/'.$tn;
                    if (realpath($file)===$file && hash_file('sha256',$file)===$i['thumbnail']) $add($tn,$file,$i['thumbnail']);
                    else unset($i['thumbnail']);
                }
                $canonical=Store::licenses()[$i['license']??'']??'';
                if ($canonical && empty($i['licenseUrl'])) $i['licenseUrl']=$canonical;
                unset($i['managed'],$i['attachment'],$i['libraryOnly'],$i['websiteHash'],$i['distributionHash'],$i['portable'],$i['collimation']['reason']);
                return $i;
            });
            if (!$private) {
                if (isset($r['reference']['variants'])&&!$r['reference']['variants']) unset($r['reference']['variants']);
                $records[$id]=$r;
            }
        }
        $name=$private?'private/revisions.json':self::SEED;
        $json=json_encode(['schema'=>1,'records'=>$records],JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR);
        $zip->addFromString($name,$json);
        $ledger['hashes'][$name]=hash('sha256',$json);
        $ledger['instructions']=$private?'Restore snapshots with the matching plugin, database, uploads, bundled files and private comparison archive. Do not distribute.':'Inspect each image credit, license and source requirement in seed.json before redistribution. Integrate only into a fresh plugin seed.';
        $zip->addFromString('manifest.json',wp_json_encode($ledger));
        Store::check($zip->close(),'Cannot finalize ZIP');
    }
    static function download(string $type): void {
        $path=wp_tempnam('positioning.zip');
        try {
            self::build($path,$type==='Private');
            nocache_headers();
            header('Content-Type: application/zip');
            header('Content-Disposition: attachment; filename="positioning-dataset.zip"');
            readfile($path);
        } finally { wp_delete_file($path); }
        exit;
    }
    private static function merge(array $old,array $new): array {
        $old['reference']['facts']+=$new['reference']['facts'];
        foreach (['images','films'] as $key) {
            $list=$key==='images'?$old['images']:Store::films($old['reference']);
            foreach ($key==='images'?$new['images']:Store::films($new['reference']) as $i) {
                if (!in_array($i['id'],array_column($list,'id'),true)) $list[]=$i;
            }
            if ($key==='images') $old['images']=$list;
            elseif ($list) {
                unset($old['reference']['radiograph']);
                $old['reference']['films']=$list;
            }
        }
        foreach ($new['reference']['charts']??[] as $key=>$chart) $old['reference']['charts'][$key]??=$chart;
        if (isset($new['reference']['chart'])) $old['reference']['chart']??=$new['reference']['chart'];
        foreach ($new['reference']['variants']??[] as $key=>$v) $old['reference']['variants'][$key]??=$v;
        return $old;
    }
    static function load(array $a,string $path): array {
        global $wpdb;
        $hash=hash_file('sha256',$path);
        $apply=isset($a['choices']);
        Store::check(!$apply||$a['hash']===$hash,'File changed since preview');
        $legacy=file_get_contents($path,false,null,0,1)==='{';
        if ($legacy) {
            $data=json_decode(file_get_contents($path),true,64,JSON_THROW_ON_ERROR);
            Store::check($data['version']===1,'Unsupported Desk export');
            $records=$data['projections'];
        } else {
            Store::check(class_exists(\ZipArchive::class),'Enable the PHP zip extension (ZipArchive) on the web server to import ZIP packages.');
            $zip=new \ZipArchive();
            Store::check($zip->open($path)===true && $zip->numFiles<5000,'Invalid ZIP');
            $size=0;$names=[];
            for ($i=0;$i<$zip->numFiles;$i++) {
                $entry=$zip->statIndex($i);$name=$entry['name'];$size+=$entry['size'];
                Store::check(!isset($names[$name]) && $entry['size']<67108864 && $size<536870912 && ($name==='manifest.json'||$name===self::SEED||preg_match('~^assets/media/anatomy/(positioning|radiographs)/(?:[a-zA-Z0-9_-]+/)+[a-zA-Z0-9_.-]+\.(jpe?g|png|webp)$~iD',$name)) && !str_contains($name,'..'),'Unsafe ZIP entry');
                $names[$name]=true;
            }
            $manifest=json_decode((string)$zip->getFromName('manifest.json'),true,32,JSON_THROW_ON_ERROR);
            Store::check($manifest['schema']===1 && $manifest['type']==='portable','Portable package required');
            foreach ($manifest['hashes'] as $name=>$sha) Store::check(isset($names[$name])&&hash('sha256',$zip->getFromName($name))===$sha,'Missing or altered ZIP entry');
            Store::check(isset($manifest['hashes'][self::SEED])&&count($names)===count($manifest['hashes'])+1,'Incomplete manifest');
            $seed=json_decode($zip->getFromName(self::SEED),true,64,JSON_THROW_ON_ERROR);
            Store::check($seed['schema']===1,'Unsupported schema');
            $records=$seed['records'];
        }
        Store::check(is_array($records)&&$records,'Empty import');
        $rows=[];$writes=[];
        foreach ($records as $id=>$r) {
            Store::check(is_string($id) && preg_match('/^[A-Z]{1,20}[0-9]{1,24}$/D',$id),'Invalid method ID');
            $old=Store::get($id);$base=$old['rev']??0;
            $mode=$a['choices'][$id]['mode']??'skip';
            Store::check(in_array($mode,['skip','merge','replace'],true),'Invalid decision');
            $write=$apply && $mode!=='skip';
            if ($write) Store::check($base===$a['choices'][$id]['base'],"$id changed after preview");
            if ($legacy) {
                Store::check($old,"Unknown Desk method $id");
                $incoming=$r['images'];$r=$old['record'];
                foreach ($incoming as $src) {
                    $index=array_search($src['id'],array_column($r['images'],'id'),true);
                    Store::check($index!==false && $r['images'][$index]['sha256']===$src['sha256'] && $src['overlayHash']===$src['sha256'],"Unmatched Desk artwork for $id");
                    $dest=&$r['images'][$index];
                    Store::check($src['revision']>=$dest['revision'],"Older Desk revision for $id");
                    if ($src['revision']===$dest['revision'] && $src['layers']!=$dest['layers']) {
                        Store::check(!$write||$mode==='replace',"Conflicting Desk geometry for $id requires Replace");
                    }
                    if ($src['revision']>$dest['revision']||$src['layers']!=$dest['layers']) {
                        $dest=array_replace($dest,array_intersect_key($src,array_flip(['layers','caption','alt','method','angle','axis','direction','revision'])));
                        unset($dest['collimation'],$r['desk'][$src['id']]['collimation']);
                        foreach (['method','direction','angle','axis'] as $attr) if (isset($src[$attr])) $r['desk'][$src['id']][$attr]=$src[$attr];
                    }
                    unset($dest);
                }
            } else {
                Store::check(self::clean($r)===$r,'Private or unrecognized record fields');
                self::map($r,static function($i,$kind)use($zip,$manifest,$write){
                    $name=Store::ROOT.$kind.'/'.$i['path'];
                    Store::check(Store::mediaAllowed($i['sha256']),'Restricted asset');
                    Store::check(isset($manifest['hashes'][$name]) && $manifest['hashes'][$name]===$i['sha256'],'Image identity mismatch');
                    unset($i['attachment'],$i['managed'],$i['libraryOnly'],$i['websiteHash'],$i['distributionHash']);
                    if (!Lab::asset($i,Store::ROOT.$kind.'/')) {
                        $tmp=wp_tempnam(basename($name));
                        try {
                            file_put_contents($tmp,$zip->getFromName($name));
                            $size=self::dimensions($tmp);
                            Store::check($size[0]===$i['width'] && $size[1]===$i['height'] && wp_check_filetype($name)['type']===$size['mime'],'Frame mismatch');
                            if ($write) self::install($tmp,$kind,$i['path']);
                            $i['managed']=true;$i['portable']=true;
                        } finally { wp_delete_file($tmp); }
                    }
                    return $i;
                });
                foreach (['audit','evidence','desk'] as $key) if (isset($old['record'][$key])) $r[$key]=$old['record'][$key];
            }
            Store::validate($id,$r,true,!$write);
            $same=$old && $r==$old['record'];
            $rows[]=['id'=>$id,'base'=>$base,'status'=>$same?'unchanged':($old?'existing revision '.$base:'new')];
            if ($write && !$same) {
                if ($mode==='merge'&&$old&&!$legacy) $r=self::merge($old['record'],$r);
                if (!$old||$r!=$old['record']) $writes[$id]=[$base,$r];
            }
        }
        if ($writes) {
            $wpdb->query('START TRANSACTION');
            try {
                foreach ($writes as $id=>[$base,$r]) Store::append($id,$base,'draft',$r);
                Store::check($wpdb->query('COMMIT')!==false,'Import failed');
            } catch (\Throwable $e) { $wpdb->query('ROLLBACK'); throw $e; }
        }
        return ['hash'=>$hash,'rows'=>$rows,'count'=>count($writes)];
    }
}

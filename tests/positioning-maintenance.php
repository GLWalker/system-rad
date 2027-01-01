<?php
// Run through WP-CLI eval-file with plugins skipped. All writes use a connection-local temporary table.
use SystemRad\PositionStore as S;
use SystemRad\PositionManager as Manager;
use SystemRad\PositionPackage as Package;
use SystemRad\PositioningLaboratoryModule as Lab;

if (!defined('WP_CLI') || !WP_CLI) exit;
global $wpdb;
require_once WP_PLUGIN_DIR.'/system-rad/src/Autoloader.php';
SystemRad\Autoloader::register();
S::check(current_user_can('manage_options') && get_option('sr_positions_v') && !get_option('sr_positions_fallback'),'Use an administrator on an initialized site.');
$prefix=$wpdb->prefix;
$original=S::table();
$test='srtest_'.bin2hex(random_bytes(8)).'_';
$table=$test.'sr_positions';
S::check(false!==$wpdb->query("CREATE TEMPORARY TABLE $table LIKE $original"),'Temporary table required');
$wpdb->prefix=$test;
try {
    S::check(S::table()===$table,'Isolation failed');
    $q=$wpdb->num_queries;
    // WP-CLI already fired init. Verify the positioning registration path directly.
    Lab::register();
    S::check(!S::latest() && $wpdb->num_queries===$q+1,'Unexpected registration query');
    $seed=S::seed();
    S::check(count($seed)===54,'Verify the reviewed projection inventory');
    foreach($seed as $id=>$record) S::append($id,0,'published',$record);
    $queries=[];
    $trace=static function($sql)use(&$queries,$table){
        if(str_contains($sql,$table))$queries[]=$sql;
        return $sql;
    };
    add_filter('query',$trace);
    $render=static fn($attrs)=>Lab::render($attrs,'',null);
    foreach(['Diagnostic','MatterPlayground','EnergyLaboratory','AtomicLaboratory','DiscoveryFilm',
             'MagneticFieldLaboratory','ElectromagneticInductionLaboratory','SkeletalAnatomyLaboratory'] as $module){
        $class='SystemRad\\'.$module.'Module';
        $class::register();
    }
    // The anatomical renderer intentionally requires a singular published Page.
    $page=get_pages(['number'=>1,'post_status'=>'publish'])[0]??null;
    S::check($page,'The rendering test requires a published Page');
    $GLOBALS['wp_query']=new WP_Query(['page_id'=>$page->ID,'post_type'=>'page']);
    foreach(glob(WP_PLUGIN_DIR.'/system-rad/blocks/*/block.json') as $path){
        $name=json_decode(file_get_contents($path),true)['name'];
        if($name==='system-rad/positioning-laboratory') continue;
        $html=do_blocks('<!-- wp:'.$name.' /-->');
        S::check(strlen($html)>50 && !$queries,'Rendering or isolation failure for '.$name);
    }
    $one=$render(['projection'=>'UE01']);
    S::check(str_contains($one,'UE01')&&!str_contains($one,'UE02') && str_contains(implode(' ',$queries),"projection IN ('UE01')"),'Single projection');
    $two=$render(['scope'=>'selected','projections'=>['UE01','UE02']]);
    S::check(str_contains($two,'UE02')&&!str_contains($two,'UE03'),'Scope leak');
    S::check(!str_contains($render(['scope'=>'selected','projections'=>['UE01','UNKNOWN00']]),'data-positioning'),'Invalid selection');
    remove_filter('query',$trace);
    do_action('enqueue_block_editor_assets');
    $handle=WP_Block_Type_Registry::get_instance()->get_registered('system-rad/positioning-laboratory')->editor_script_handles[0];
    S::check(str_contains(implode('',wp_scripts()->get_data($handle,'before')?:[]),'UE02'),'Missing inspector options');
    $request=['id'=>'UE01','base'=>1,'op'=>'draft','record'=>$seed['UE01']];
    $request['record']['title']='Synthetic change';
    S::check(Manager::dispatch($request)===2,'Draft save');
    S::check(!str_contains($render(['projection'=>'UE01']),'Synthetic change'),'Draft leaked');
    S::check(str_contains(Lab::preview('UE01',S::get('UE01')['record']),'Synthetic change'),'Preview');
    try { Manager::dispatch($request); throw new RuntimeException('Stale draft accepted'); }
    catch(DomainException $e){ S::check(str_contains($e->getMessage(),'has changed'),'Wrong failure'); }
    $request['base']=2;
    $request['op']='published';
    S::check(Manager::dispatch($request)['rev']===3 && str_contains($render(['projection'=>'UE01']),'Synthetic change'),'Publish');
    Manager::dispatch(['op'=>'defaults','confirmed'=>true,'id'=>'UE01','bases'=>['UE01'=>3]]);
    S::check(S::get('UE01')['record']==$seed['UE01'] && S::latest(true)['UE01']['rev']===3,'Single restore');
    $bases=array_fill_keys(array_keys($seed),1);
    $bases['UE01']=4;
    $all=['op'=>'defaults-all','confirmed'=>true,'bases'=>$bases];
    $bad=$all;
    $bad['bases'][array_key_last($bases)]=99;
    try { Manager::dispatch($bad); throw new RuntimeException('Stale restore accepted'); }
    catch(DomainException $e){ S::check(S::get('UE01')['rev']===4,'Rollback'); }
    S::check(Manager::dispatch($all)===54,'Global restore');
    foreach(S::latest() as $id=>$row) S::check($row['stage']==='draft' && $row['record']==$seed[$id],'Restore mismatch');
    $image=$seed['UE01']['images'][0];
    $image['websiteHash']=$image['sha256'];
    $image['distributionHash']='';
    S::check(S::mediaDecision($image,false)[1]==='' && S::mediaDecision($image,false,true)[1]!=='','Separate permissions');
    $file=wp_tempnam('legacy.json');
    try {
        $legacy=['version'=>1,'projections'=>['UE01'=>$seed['UE01']]];
        $legacy['projections']['UE01']['images'][0]['revision']++;
        file_put_contents($file,wp_json_encode($legacy));
        $plan=Package::load([],$file);
        $out=Package::load(['hash'=>$plan['hash'],'choices'=>['UE01'=>['mode'=>'merge','base'=>5]]],$file);
        S::check($out['count']===1 && S::latest(true)['UE01']['rev']===3,'Legacy draft import');
    } finally { wp_delete_file($file); }
    $versions=array_map(static fn($item)=>$item['rev'],S::latest());
    S::check(Manager::dispatch(['op'=>'defaults-publish','confirmed'=>true,'bases'=>$versions])===54,'Published restore');
    foreach(S::latest(true) as $id=>$item) S::check($item['record']==$seed[$id],'Published default mismatch');
    echo "Positioning maintenance checks passed\n";
} finally {
    $wpdb->prefix=$prefix;
    $wpdb->query("DROP TEMPORARY TABLE IF EXISTS $table");
}

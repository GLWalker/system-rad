<?php
// Run with wp --skip-plugins --skip-themes --user=1 eval-file. Writes only to a temporary table.
use SystemRad\PositionStore as S;
use SystemRad\PositionManager as Manager;
if (!defined('WP_CLI') || !WP_CLI) exit;
global $wpdb;
require_once WP_PLUGIN_DIR.'/system-rad/src/Autoloader.php';
SystemRad\Autoloader::register();
S::check(current_user_can('manage_options'),'Administrator required');
$prefix=$wpdb->prefix;
$source=S::table();
$tmp='srtest_'.bin2hex(random_bytes(8)).'_';
$table=$tmp.'sr_positions';
S::check(false!==$wpdb->query("CREATE TEMPORARY TABLE $table LIKE $source"),'Isolation unavailable');
try {
    S::check($wpdb->query("INSERT INTO $table SELECT * FROM $source")>0,'Missing pilot records');
    $wpdb->prefix=$tmp;
    S::check(S::table()===$table,'Isolation failed');
    $protected=S::history('UE01');
    $public=S::latest(true);
    $old=S::get('HS01');
    $expected=$old['record'];
    $fields=['patient'=>['Temporary test ',['value'=>90,'unit'=>'°','axis'=>'position']],'aid'=>['Test support']];
    $tech=explode(' ','sid ir grid aec dependencies alternatives exceptions');
    foreach ($tech as $key) $fields[$key]=['Protected test'];
    $item=['title'=>$expected['title'],'reference'=>['facts'=>$fields,'variants'=>(object)[]]];
    $doc=['schema'=>'wsfive.positioning.instructions','version'=>1,'producer'=>'WS04','records'=>['HS01'=>$item]];
    $call=static fn($d,$a=[])=>Manager::dispatch(['op'=>'instructions','files'=>[json_encode($d)]]+$a);
    $reject=static function($d,$a=[])use($call){
        try { $call($d,$a); } catch (DomainException $e) { return; }
        throw new Exception('Unsafe import accepted');
    };
    $reject(['records'=>['UE02'=>$item]]+$doc);
    $preview=$call($doc);
    $rows=array_column($preview['records']['HS01']['rows'],null,'key');
    S::check(count($rows['patient']['overrides'])>0,'Missing overrides');
    $args=['proof'=>$preview['proof'],'selected'=>['HS01'=>['patient']]];
    foreach ($tech as $key) {
        S::check($rows[$key]['status']==='Protected','Technical field exposed');
        $reject($doc,['selected'=>['HS01'=>[$key]]]+$args);
    }
    $reject(['records'=>['UE01'=>$item]]+$doc);
    $reject(['records'=>['UE01'=>$item,'HS01'=>$item]]+$doc);
    foreach (['title','division','region','sort','images','audit','evidence','desk'] as $key) {
        $bad=$doc;$bad['records']['HS01'][$key]='changed';$reject($bad);
    }
    foreach (['variants','chart','films','radiograph'] as $key) {
        $bad=$doc;$bad['records']['HS01']['reference'][$key]=['x'];$reject($bad);
    }
    foreach ([null,[],[''],['<b>'],[str_repeat('x',501)],['a'=>1],[['value'=>1,'unit'=>'mm']],[['unit'=>'cm','value'=>2,'max'=>1]]] as $value) {
        $bad=$doc;$bad['records']['HS01']['reference']['facts']['patient']=$value;$reject($bad);
    }
    $changed=$doc;unset($changed['records']['HS01']['title']);$reject($changed,$args);
    S::check(S::get('HS01')===$old,'Preview wrote a revision');
    $result=$call($doc,$args);
    $expected['reference']['facts']['patient']=$fields['patient'];
    $new=S::get('HS01');
    S::check($new['stage']==='draft'&&$new['rev']===$old['rev']+1&&$new['record']===$expected,'Unexpected revision diff');
    $reject($doc,$args);
    $again=$call($doc);
    S::check($again['records']['HS01']['rows'][0]['status']==='Unchanged','Repeat preview mismatch');
    $reject($doc,['proof'=>$again['proof'],'selected'=>['HS01'=>['patient']]]);
    S::check(S::get('HS01')===$new&&S::history('UE01')===$protected&&S::latest(true)===$public,'History or publication changed');
    $chart=['label'=>'Range test','type'=>'category','rows'=>[['Average Adult',52,61,1.5,3]]];
    $html=SystemRad\PositionTechnical::render([$chart],'');
    S::check(str_contains($html,'52–61')&&str_contains($html,'1.5–3'),'Lost a range endpoint');
    $single=['type'=>'category','label'=>'Digit','voltageUnit'=>'kV','rows'=>[['Small',52,52,1.5,1.5]]];
    $measured=['type'=>'measured','label'=>'Measured','variant'=>'a','rows'=>[['Medium','*3-4',55,2]]];
    $html=SystemRad\PositionTechnical::render([$single,$measured],'a');
    S::check(substr_count($html,'class="wp-block-table"')===2&&str_contains($html,'>kV</th>')&&str_contains($html,'<td>52</td><td>1.5</td>')&&str_contains($html,'*3-4'),'Single value or thickness missing');
    S::check(!str_contains(SystemRad\PositionTechnical::render([$measured],'b'),'Measured'),'Wrong setup');
    $request=['schema'=>'wsfive.positioning.technical','version'=>1,'producer'=>'Tests',
        'records'=>['UE07'=>['reference'=>['facts'=>['sid'=>['Replacement test']],'charts'=>['trial'=>$chart]]]]];
    $technical=static fn($data,$args=[])=>Manager::dispatch(['op'=>'technical-import','files'=>[json_encode($data)]]+$args);
    $plan=$technical($request);
    $planned=array_column($plan['records']['UE07']['rows'],'status','key');
    S::check($planned['sid']==='Replace'&&$planned['chart/trial']==='Changed','Missing-only preview');
    $technical($request,['proof'=>$plan['proof'],'selected'=>['UE07'=>['chart/trial']]]);
    $v=S::get('UE07');
    $r=$v['record'];
    S::check($r['reference']['facts']['sid']!==['Replacement test'],'Unselected replacement');
    $r['reference']['charts']['measurement']=$measured;
    unset($r['reference']['charts']['measurement']['variant']);
    $r['reference']['charts']['measurement']['rows'][0][2]+=1;
    if (isset($r['reference']['chart'])) $r['reference']['chart']['rows'][0][2]+=1;
    $r['reference']['facts']['sid']=['Owner edit'];
    Manager::dispatch(['op'=>'published','id'=>'UE07','base'=>$v['rev'],'record'=>$r]);
    $active=S::catalog(['UE07'])['UE07']['reference'];
    S::check(($active['chart']??null)===($r['reference']['chart']??null)&&$active['charts']['measurement']===$r['reference']['charts']['measurement']&&$active['charts']['trial']===$chart,'Edited values lost');
    $request['records']['UE07']['reference']['charts']['trial']['rows'][0][1]=62;
    try { $technical($request);throw new Exception('Inverted range accepted'); } catch (DomainException $e) {}
    echo "PASS selective draft, overrides, technical range and edit checks, identity, validation, preview binding, replay and publication integrity\n";
} finally {
    $wpdb->prefix=$prefix;
    $wpdb->query("DROP TEMPORARY TABLE IF EXISTS $table");
}

<?php
declare(strict_types=1);
namespace SystemRad;
defined('ABSPATH') || exit;

final class PositionStore {
    const VERSION = 1;
    const ROOT = 'assets/media/anatomy/';
    const DIR = '/blocks/positioning-laboratory/';
    const CATALOG = [
        'UE' => ['Upper Extremity', [
            'Fingers' => ['PA finger', 'Oblique finger', 'Lateral finger'],
            'Thumb' => ['AP thumb', 'Oblique thumb', 'Lateral thumb'],
            'Hand' => ['PA hand', 'Oblique hand', 'Lateral hand', 'AP hand'],
            'Wrist' => ['PA wrist', 'Oblique wrist', 'Lateral wrist', 'Stecher wrist', 'Gaynor-Hart', 'PA wrist with ulnar deviation'],
            'Forearm' => ['AP forearm', 'Lateral forearm'],
            'Elbow' => ['AP elbow', 'External oblique elbow', 'Internal oblique elbow', 'Lateral elbow', 'Coyle (for radial head)'],
        ]],
        'HS' => ['Humerus & Shoulder', [
            'Humerus' => ['AP humerus', 'Lateral humerus'],
            'Shoulder' => ['AP shoulder internal rotation', 'AP shoulder external rotation', 'AP shoulder neutral rotation', 'Transthoracic lateral shoulder (Lawrence)', 'Scap Y for dislocation (PA oblique)', 'Grashey', 'Inferosuperior axial shoulder'],
            'Scapula' => ['AP scapula', 'Lateral scapula for scapular body', 'Lateral scapula for acromion and coracoid'],
            'Clavicle' => ['AP clavicle', 'AP Axial clavicle'],
            'AC Joints' => ['AC joints with weights', 'AC joints without weights'],
        ]],
        'LE' => ['Lower Extremity', [
            'Toes' => ['AP toe', 'Oblique toe', 'Lateral toe'],
            'Foot' => ['AP foot', 'Oblique foot', 'Lateral foot'],
            'Calcaneus' => ['Axial calcaneus', 'Lateral calcaneus'],
            'Ankle' => ['AP ankle', 'Mortise ankle', 'Oblique ankle', 'Lateral ankle'],
            'Tibia and Fibula' => ['AP tib/fib', 'Lateral tib/fib'],
            'Knee' => ['AP knee', 'Medial oblique knee', 'Lateral oblique knee', 'Lateral knee', 'AP weight-bearing knee'],
            'Femur' => ['AP femur', 'Lateral femur'],
        ]],
        'PH' => ['Pelvis & Hip', [
            'Pelvis' => ['AP pelvis', 'AP axial pelvis'],
            'Hip' => ['AP hip', 'Lateral hip', 'Cross-table lateral hip'],
            'Acetabulum' => ['Oblique acetabulum (Judet)'],
            'SI Joints' => ['AP axial SI joints', 'Oblique SI joints'],
        ]],
        'VC' => ['Vertebral Column', [
            'Cervical' => ['AP axial cervical spine', 'Lateral cervical spine', 'AP open mouth'],
            'Thoracic' => ['AP thoracic spine', 'Lateral thoracic spine'],
            'Lumbar' => ['AP lumbar spine', 'Lateral lumbar spine', 'Oblique lumbar spine'],
            'Sacrum' => ['AP axial sacrum', 'Lateral sacrum'],
            'Coccyx' => ['AP axial coccyx', 'Lateral coccyx'],
        ]],
        'TX' => ['Thorax', [
            'Chest' => ['PA chest', 'Lateral chest', 'AP chest'],
            'Ribs' => ['AP ribs', 'PA ribs', 'Oblique ribs'],
            'Sternum' => ['RAO sternum', 'Lateral sternum'],
            'SC Joints' => ['PA SC joints', 'Oblique SC joints'],
        ]],
        'AB' => ['Abdomen', [
            'Abdomen' => ['AP supine abdomen', 'AP upright abdomen', 'Left lateral decubitus abdomen'],
        ]],
        'SF' => ['Skull & Facial Bones', [
            'Skull' => ['AP axial skull (Towne)', 'Lateral skull'],
            'Facial Bones' => ['Waters facial bones', 'Lateral facial bones'],
            'Orbits' => ['Rhese orbits'],
            'Nasal Bones' => ['Lateral nasal bones'],
            'Mandible' => ['PA mandible', 'Axiolateral oblique mandible'],
            'TMJ' => ['Axiolateral TMJ'],
            'Sinuses' => ['Waters sinuses', 'Lateral sinuses'],
        ]],
    ];
    static function licenses(): array {
        $licenses=['Unknown / not established'=>'','Original WSFive work / owner rights'=>'','Public domain'=>'',
            'CC0 1.0'=>'https://creativecommons.org/publicdomain/zero/1.0/'];
        foreach (['BY','BY-SA','BY-NC','BY-NC-SA','BY-ND','BY-NC-ND'] as $code) {
            $licenses["CC $code 4.0"]='https://creativecommons.org/licenses/'.strtolower($code).'/4.0/';
        }
        return $licenses+['CC BY-NC-SA 3.0'=>'https://creativecommons.org/licenses/by-nc-sa/3.0/',
            'Used with permission'=>'','Other license'=>''];
    }
    static function eligibleFilm(array $image): bool {
        $license=$image['license']??'';
        $licenses=self::licenses();
        if (!$license || !isset($licenses[$license]) || $license===array_key_first($licenses)) return false;
        if (!empty($image['licenseUrl']) && (!is_string($image['licenseUrl']) || !preg_match('~^https://[^/ ]+~D',$image['licenseUrl']))) return false;
        if (!empty($image['managed']) && empty($image['portable'])) return false;
        if (in_array($license,['Other license','Used with permission'],true) && empty($image['licenseUrl'])) return false;
        return PositioningLaboratoryModule::text($image['credit']??null)
            && is_string($image['source']??null) && preg_match('~^https://[^/ ]+~D',$image['source'])
            && filter_var($image['source'],FILTER_VALIDATE_URL)!==false;
    }

    // Legacy snapshots keep their original decision until the administrator reviews this file.
    static function mediaDecision(array $i,bool $film,bool $distribution=false): array {
        $key=$distribution?'distributionHash':'websiteHash';
        $action=$distribution?'Include in portable distribution':'Enable this image';
        $restricted=!empty($i['libraryOnly']) || !self::mediaAllowed($i['sha256']);
        $legacy=!$restricted && ($film ? self::eligibleFilm($i) :
            (empty($i['managed']) && !isset($i['portable']) || !empty($i['portable']) && self::eligibleFilm($i)));
        if ($distribution) $legacy=$legacy && ($i['portable']??empty($i['managed']));
        if ($legacy && (!array_key_exists($key,$i) || ($i[$key]===$i['sha256'] && empty($i['license'])))) return [true,''];
        if (($i[$key]??'')!==$i['sha256']) {
            $why=$restricted?'Historical private-source match. ':'';
            return [false,$why.'Review permission and select “'.$action.'”.'];
        }
        $license=$i['license']??'';
        $licenses=self::licenses();
        if (!isset($licenses[$license]) || $license===array_key_first($licenses)) return [true,'Choose the applicable license.'];
        if (str_starts_with($license,'CC BY') || in_array($license,['Other license','Used with permission'],true)) {
            if (!PositioningLaboratoryModule::text($i['credit']??null)) return [true,'Enter the required credit or attribution.'];
            if (!self::sourceUrl($i['source']??'')) return [true,'Enter a valid HTTP or HTTPS source URL for this license.'];
            if (!$licenses[$license] && !self::sourceUrl($i['licenseUrl']??'')) return [true,'Provide the permission or license URL.'];
        }
        return [true,''];
    }
    static function sourceUrl($value): bool {
        return is_string($value) && preg_match('~^https?://~i',$value) && filter_var($value,FILTER_VALIDATE_URL)!==false;
    }

    const STATES = ['unknown','documented N/A','supported','provisional','conflict','restricted'];

    static function table(): string {
        global $wpdb;
        return $wpdb->prefix.'sr_positions';
    }
    static function check($ok,string $message): void {
        if (!$ok) throw new \DomainException($message);
    }
    static function seed(array $private=[]): array {
        $dir=dirname(__DIR__).self::DIR;
        $read=static fn($file)=>json_decode(file_get_contents($dir.$file.'.json'),true,64,JSON_THROW_ON_ERROR);
        if (is_file($dir.'seed.json')) {
            $seed=$read('seed');
            self::check($seed['schema']===self::VERSION,'Unsupported seed version');
            return $seed['records'];
        }
        $rows=$read('registry')['projections'];
        $refs=$read('reference')['projections'];
        $sort=0;
        foreach ($rows as $id=>&$r) {
            $r+=['division'=>self::CATALOG[substr($id,0,2)][0],'sort'=>++$sort*10,'reference'=>$refs[$id]];
            if (isset($private[$id])) {
                $a=$private[$id];
                $r['audit']=$a;
                $r['evidence']=['status'=>($a['parity'][0]['status']==='Supported written core'?'supported':'provisional')];
                foreach ($a['owner'] as $key=>$saved) {
                    $r['desk'][$key]=array_diff_key($saved['data'],array_flip(['layers','caption','alt']));
                }
            }
        }
        return $rows;
    }
    static function migrate(bool $dry=true,array $private=[]): int {
        global $wpdb;
        if (get_option('sr_positions_v')) return 0;
        $rows=self::seed($private);
        self::check($rows,'Empty seed');
        foreach ($rows as $id=>$r) self::validate($id,$r,true);
        if ($dry) return count($rows);
        $t=self::table();
        $sql="CREATE TABLE IF NOT EXISTS $t (projection varchar(48) NOT NULL, rev bigint unsigned NOT NULL, stage varchar(12) NOT NULL, actor bigint unsigned NOT NULL, created datetime NOT NULL, version int NOT NULL, payload longtext NOT NULL, PRIMARY KEY (projection,rev)) ENGINE=InnoDB ".$wpdb->get_charset_collate();
        self::check($wpdb->query($sql)!==false,'Cannot create revision store');
        $wpdb->query('START TRANSACTION');
        try {
            self::check(!$wpdb->get_var("SELECT COUNT(*) FROM $t"),'Existing revisions retained. Resume the existing store instead of seeding.');
            foreach ($rows as $id=>$r) self::append($id,0,'published',$r);
            foreach ($rows as $id=>$r) self::check(self::get($id)['record']==$r,"Readback failed for $id");
            self::check($wpdb->query('COMMIT')!==false,'Migration commit failed');
            self::check(add_option('sr_positions_v',self::VERSION,'',false),'Check store activation');
            return count($rows);
        } catch (\Throwable $e) {
            $wpdb->query('ROLLBACK');
            throw $e;
        }
    }
    static function activate(): void {
        try { self::migrate(false); }
        catch (\Throwable $e) { wp_die(esc_html($e->getMessage())); }
    }
    static function latest(bool $public=false,?array $ids=null): array {
        global $wpdb;
        $t=self::table();
        $where=$public?"WHERE stage!='draft'":'';
        if ($ids!==null) {
            if (!$ids) return [];
            $where.=($public?' AND ':'WHERE ').$wpdb->prepare('projection IN ('.implode(',',array_fill(0,count($ids),'%s')).')',...array_values($ids));
        }
        $out=[];
        foreach ($wpdb->get_results("SELECT a.* FROM $t a JOIN (SELECT projection,MAX(rev) rev FROM $t $where GROUP BY projection) b USING(projection,rev)",ARRAY_A) as $row) {
            if (!$public || $row['stage']==='published') $out[$row['projection']]=self::decode($row);
        }
        return $out;
    }
    static function catalog(?array $ids=null): array {
        if (!get_option('sr_positions_v') || get_option('sr_positions_fallback')) {
            $seed=self::seed();
            return $ids===null?$seed:array_intersect_key($seed,array_flip($ids));
        }
        $rows=[];
        foreach (self::latest(true,$ids) as $id=>$snapshot) {
            if (!preg_match('/^[A-Z]+[0-9]+$/D',$id) || !PositioningLaboratoryModule::text($snapshot['record']['title']??null) || !PositioningLaboratoryModule::text($snapshot['record']['region']??null)) continue;
            $rows[$id]=PositionPublication::resolve($id,$snapshot['record']);
        }
        uasort($rows,static fn($a,$b)=>$a['sort']<=>$b['sort']);
        return $rows;
    }
    static function decode(array $row): array {
        $row['record']=json_decode($row['payload'],true,64,JSON_THROW_ON_ERROR);
        unset($row['payload']);
        $row['rev']=(int)$row['rev'];
        return $row;
    }
    static function get(string $id,int $rev=0): ?array {
        global $wpdb;
        $t=self::table();
        $tail=$rev?' AND rev=%d':' ORDER BY rev DESC LIMIT 1';
        $row=$wpdb->get_row($wpdb->prepare("SELECT * FROM $t WHERE projection=%s".$tail,...($rev?[$id,$rev]:[$id])),ARRAY_A);
        return $row?self::decode($row):null;
    }
    static function history(string $id): array {
        global $wpdb;
        return $wpdb->get_results($wpdb->prepare('SELECT rev,stage,created,actor,version FROM '.self::table().' WHERE projection=%s ORDER BY rev DESC',$id),ARRAY_A);
    }
    static function append(string $id,int $base,string $stage,array $record): int {
        global $wpdb;
        self::check(!get_option('sr_positions_fallback'),'Recovery mode is read-only');
        self::check(in_array($stage,['published','draft','archived'],true),'Unknown stage');
        self::check($base>=0 && (self::get($id)['rev']??0)===$base,"$id has changed. Reopen and compare before saving.");
        self::validate($id,$record,$stage==='published');
        $payload=json_encode($record,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR);
        $old=$wpdb->suppress_errors();
        try {
            $ok=$wpdb->insert(self::table(),['projection'=>$id,'rev'=>$base+1,'stage'=>$stage,'actor'=>get_current_user_id(),'created'=>current_time('mysql',true),'version'=>self::VERSION,'payload'=>$payload]);
        } finally { $wpdb->suppress_errors($old); }
        self::check($ok,"Could not append $id. Check revision and storage.");
        return $base+1;
    }
    // Historical matches default to withheld across methods until individually reviewed.
    static function mediaAllowed(string $hash): bool {
        static $blocked;
        if (!isset($blocked)) {
            $blocked=[];
            if (get_option('sr_positions_v')) {
                foreach (self::latest() as $entry) {
                    foreach ($entry['record']['audit']['images']??[] as $asset) {
                        if ($asset['status']==='Private R9') $blocked[$asset['sha256']]=true;
                    }
                    foreach (array_merge($entry['record']['audit']['owner']??[],$entry['record']['audit']['slots']??[]) as $save) {
                        if (!empty($save['source']['sha256'])) $blocked[$save['source']['sha256']]=true;
                    }
                }
            }
        }
        return !isset($blocked[$hash]);
    }
    static function keys(array $data,string $keys): void {
        self::check(!array_diff(array_keys($data),explode(' ',$keys)),'Unrecognized schema field');
    }
    static function validate(string $id,array $r,bool $publish,bool $verifiedArchive=false): void {
        $lab=PositioningLaboratoryModule::class;
        self::check(preg_match('/^[A-Z]{1,20}[0-9]{1,24}$/D',$id),'Use uppercase letters followed by digits');
        foreach (['title','division','region'] as $k) self::check($lab::text($r[$k]??null),"$id requires a plain text $k");
        $groups=array_column(self::CATALOG,1,0);
        self::check(isset($groups[$r['division']][$r['region']]),'Choose a region within the selected division');
        self::check(is_int($r['sort']) && is_array($r['images']) && is_array($r['reference']['facts']),"$id invalid structure");
        self::keys($r,'title region division sort method initial images reference audit desk evidence');
        $ref=$r['reference'];
        self::keys($ref,'facts variants chart charts radiograph films');
        self::check(!isset($ref['films'],$ref['radiograph']),'Conflicting radiograph formats');
        if (isset($ref['chart'])) self::keys($ref['chart'],'label rows adjacentGridNote rowIds');
        if (!empty($r['method'])) self::check($lab::text($r['method']),'Use plain text for method');
        if (!empty($r['initial'])) self::check(is_string($r['initial']),'Invalid initial illustration');
        foreach ($r['desk']??[] as $metadata) {
            if (!isset($metadata['fieldRotation'])) continue;
            $rotation=$metadata['fieldRotation'];
            $points=$rotation['points']??[];
            self::check(is_array($points) && array_keys($points)===[0,1,2,3] &&
                is_int($rotation['degrees']??null) && abs($rotation['degrees'])<=90,'Invalid rotation reference');
            if (isset($rotation['anchor'])) $points[]=$rotation['anchor'];
            foreach ($points as $point) {
                self::check(is_array($point) && array_keys($point)===[0,1],'Invalid rotation point');
                foreach ($point as $n) self::check((is_float($n)||is_int($n))&&is_finite($n),'Invalid rotation value');
            }
        }
        $ids=[];
        foreach (['positioning'=>$r['images'],'radiographs'=>self::films($ref)] as $kind=>$items) {
            foreach ($items as $i) {
                self::keys($i,'id sha256 path width height status orientation caption alt layers method direction axis angle revision overlayHash thumbnail collimation defaults credit license source limit licenseUrl variant attachment managed portable libraryOnly websiteHash distributionHash');
                self::check(!empty($i['libraryOnly'])||self::mediaAllowed($i['sha256']),'Private source files cannot be used here');
                foreach (['websiteHash','distributionHash'] as $permission) {
                    if (isset($i[$permission])) self::check(in_array($i[$permission],['',$i['sha256']],true),'Permission does not match this image. Review media permissions.');
                }
                foreach (['managed','portable','libraryOnly'] as $flag) if (isset($i[$flag])) self::check(is_bool($i[$flag]),'Invalid media flag');
                if (isset($i['defaults'])) {
                    self::keys($i['defaults'],'marker field cr');
                    foreach ($i['defaults'] as $v) self::check(is_bool($v),'Invalid display default');
                }
                if (isset($i['collimation'])) self::keys($i['collimation'],'mode anchor reason');
                $key=$i['id'];
                self::check(preg_match('/^[A-Za-z0-9_-]+$/D',$key)&&!isset($ids[$key]),"$id invalid or duplicate media identity");
                $ids[$key]=$i['sha256'];
                self::check(is_string($i['sha256']) && preg_match('/^[a-f0-9]{64}$/D',$i['sha256']) && is_int($i['width']) && is_int($i['height']) && $i['orientation']===1,'Invalid asset binding');
                if (isset($i['limit'])) {
                    self::check(is_string($i['limit']) && strlen($i['limit'])<=4000 && !preg_match('/[<>\x00]/',$i['limit']),"Use plain text for image limitations on $key");
                }
                foreach (['credit','source','license','licenseUrl','variant'] as $field) {
                    if (!empty($i[$field])) self::check($lab::text($i[$field]),"Check $field on $key");
                }
                self::check($verifiedArchive || $lab::asset(array_replace($i,['caption'=>'Check','alt'=>'Check']),self::ROOT.$kind.'/'),"$id invalid image, frame or hash for $key");
                if (!$publish) continue;
                self::check($lab::approved($i),"$key needs caption and alternative text");
                if ($kind==='radiographs') {
                    self::check(empty($i['variant'])||in_array($i['variant'],array_column($r['images'],'id'),true),"Check related setup for $key");
                    continue;
                }
                $l=array_filter($i['layers'],static fn($v)=>$v!==null)+['shade'=>$i['layers']['shade']??null];
                self::check($i['overlayHash']===$i['sha256'] && $lab::geometry($l)==$l,"$key invalid overlay");
                $mode=$i['collimation']['mode']??null;
                if ($mode!==null) {
                    self::check(in_array($mode,['symmetric','separate','asymmetric'],true) && isset($l['field'],$l['cr']),"$key invalid field relationship");
                    if ($mode==='separate') {
                        $anchor=$i['collimation']['anchor']??[];
                        self::check(isset($lab::geometry(['cr'=>['mode'=>'point','target'=>$anchor]])['cr']),"$key invalid plane anchor");
                    }
                }
                if (isset($l['field'])) foreach ($l['field'] as $n=>[$x,$y]) {
                    [$a,$b]=$l['field'][($n+1)%4]; [$c,$d]=$l['field'][($n+2)%4];
                    self::check(($a-$x)*($d-$y)-($b-$y)*($c-$x)>.00001,"$key invalid corners");
                }
                if (($l['cr']['mode']??'')==='beam') {
                    $a=$l['cr']['start']??$l['cr']['target']; $b=$l['cr']['target'];
                    self::check(hypot($a[0]-$b[0],$a[1]-$b[1])>.015,"$key beam origin too close to target");
                }
            }
        }
        if (array_key_exists('charts',$ref)) {
            self::check(is_array($ref['charts']),'Invalid reference charts');
            PositionTechnical::validate($ref['charts'],$r['images']);
        }
        if (isset($ref['chart'])) {
            $chart=$ref['chart'];
            self::check(is_string($chart['label']??'') && is_array($chart['rows']) && (!isset($chart['rowIds'])||count($chart['rowIds'])===count($chart['rows'])),'Invalid technique table structure');
            if ($publish) {
                $warnings=[];
                foreach (array_merge([''],array_keys($ref['variants']??[])) as $scope) PositionPublication::qualified($id,$r,$scope,$warnings);
                self::check(!$warnings,'Check chart label, thickness, kVp and mAs before publishing.');
            }
            PositionPublication::rows($chart);
            foreach ($ref['variants']??[] as $variant) PositionPublication::rows($chart,$variant['rows']??[]);
        }
        if (!$publish) return;
        self::check(in_array($r['evidence']['status']??'unknown',self::STATES,true),'Invalid evidence state');
        self::check(empty($r['initial'])||in_array($r['initial'],array_column($r['images'],'id'),true),'Check starting illustration');

        $sets=[$ref['facts']];
        foreach ($ref['variants']??[] as $key=>$v) {
            self::keys($v,'facts sha256 rows');
            self::check(in_array($key,array_column($r['images'],'id'),true)&&($ids[$key]??null)===$v['sha256'],"$key stale override");
            $sets[]=$v['facts'];
        }
        foreach ($sets as $facts) {
            self::keys($facts,'purpose safety rotation aec dependencies alternatives exceptions cautions patient part aid target beam sid oid ir grid field motion marker detail profile coverage orientation top bottom left right overlap clear check joints anatomy alignment notes');
            foreach ($facts as $k=>$v) {
                self::check($lab::fact($v),"$id invalid $k. Use up to 500 bytes of plain text.");
                foreach ($v as $run) if (is_array($run)) self::keys($run,'unit value width2 max axis');
            }
        }
    }
    static function films(array $ref): array {
        return $ref['films']??(isset($ref['radiograph'])?[$ref['radiograph']]:[]);
    }
}

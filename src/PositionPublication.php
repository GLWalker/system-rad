<?php
declare(strict_types=1);
namespace SystemRad;
use SystemRad\PositionStore as Store;
use SystemRad\PositioningLaboratoryModule as Lab;
defined('ABSPATH') || exit;

// Keep the editorial snapshot intact. Only resolved, qualified rows cross into a viewer or dataset.
final class PositionPublication {
    const CELLS=['profile','cm','kvp','mas'];

    static function rows(array $chart,array $patches=[]): array {
        $rows=[];
        foreach ($chart['rows']??[] as $index=>$row) {
            $id=$chart['rowIds'][$index]??'r'.$index;
            Store::check(is_string($id)&&preg_match('/^[a-zA-Z][a-zA-Z0-9_-]*$/D',$id)&&!isset($rows[$id]),'Invalid or duplicate technique row ID');
            Store::check(is_array($row)&&array_keys($row)===[0,1,2,3],'Malformed technique row');
            $rows[$id]=$row;
        }
        foreach ($patches as $id=>$patch) {
            Store::check(is_string($id)&&preg_match('/^[a-zA-Z][a-zA-Z0-9_-]*$/D',$id),'Invalid profile identity');
            Store::keys($patch,'profile cm kvp mas omit added');
            if (!empty($patch['omit'])) { unset($rows[$id]); continue; }
            if (!isset($rows[$id])&&empty($patch['added'])) continue;
            $rows[$id]??=['','',null,null];
            foreach (self::CELLS as $n=>$key) if (array_key_exists($key,$patch)) $rows[$id][$n]=$patch[$key];
        }
        foreach ($rows as $row) {
            foreach ($row as $cell) Store::check(is_scalar($cell)||is_null($cell),'Invalid technique cell');
        }
        return $rows;
    }

    private static function problem(array $row,array $chart,array $source,bool $context): string {
        foreach (['Profile','Thickness (cm)'] as $n=>$label) if (!Lab::text($row[$n]) && !($n===1 && is_string($row[1])&&preg_match('/^<\d+$/D',$row[1]))) return "$label required";
        foreach ([2=>'kVp',3=>'mAs'] as $n=>$name) {
            $value=$row[$n];
            if (!(is_int($value)||is_float($value))||$value<=0||$value>150) return "$name must be above 0 and at most 150";
        }
        if (!Lab::text($chart['label']??null)) return 'Chart qualification required';
        if (!Lab::chart(array_replace($chart,['rows'=>[$row]]))) return 'Check thickness range or chart format';
        if (!$context || ($chart['label']??'')!==($source['label']??null) ||
            ($chart['adjacentGridNote']??false)!==($source['adjacentGridNote']??false)) return 'Chart context differs from verified reference';
        foreach ($source['rows']??[] as $known) {
            if ($known[0]===$row[0] && $known[1]===$row[1] && $known[2]==$row[2] && $known[3]==$row[3]) return '';
        }
        return 'Profile, thickness, kVp and mAs combination lacks matching evidence';
    }

    static function qualified(string $id,array $r,string $key,array &$warnings): array {
        $ref=$r['reference'];
        $chart=$ref['chart']??[];
        $variant=$ref['variants'][$key]??[];
        if (!$chart && empty($variant['rows'])) return [];
        // The bundled transcription is an evidence allowlist, never a runtime record fallback.
        static $evidence;
        if ($evidence===null) {
            $path=dirname(__DIR__).Store::DIR.'reference.json';
            $evidence=is_readable($path)&&!is_link($path)?(json_decode(file_get_contents($path),true)['projections']??[]):[];
        }
        $source=$evidence[$id]??[];
        $facts=($variant['facts']??[])+$ref['facts'];
        $context=true;
        foreach (['sid','grid','ir','dependencies','aec','alternatives','exceptions'] as $factor) {
            if (($facts[$factor]??null)!=($source['facts'][$factor]??null)) $context=false;
        }
        $result=[];
        $index=0;
        foreach (self::rows($chart,$variant['rows']??[]) as $rowId=>$row) {
            $index++;
            $reason=self::problem($row,$chart,$source['chart']??[],$context);
            if (!$reason) { $result[$rowId]=$row; continue; }
            $prior=$r['evidence']['verifiedRows'][$key?:'base'][$rowId]??null;
            $held=is_array($prior) && !self::problem($prior,$chart,$source['chart']??[],$context);
            if ($held) $result[$rowId]=$prior;
            if ($held || trim((string)$row[0].(string)$row[1])!=='' || $row[2]!==null || $row[3]!==null) {
                $warnings[]=['scope'=>$key,'row'=>$rowId,'message'=>'Row '.$index.' · '.$reason.($held?' · previous verified row retained':' · withheld')];
            }
        }
        return $result;
    }

    static function retain(string $id,array &$r,?array $previous): void {
        unset($r['evidence']['verifiedRows']);
        if (!$previous || empty($r['reference']['chart'])) return;
        $discard=[];
        $base=self::qualified($id,$previous,'',$discard);
        $r['evidence']['verifiedRows']['base']=$base;
        foreach ($r['reference']['variants']??[] as $key=>$variant) {
            $prior=$previous['reference']['variants'][$key]??null;
            $r['evidence']['verifiedRows'][$key]=$prior && $prior['sha256']===$variant['sha256'] ?
                self::qualified($id,$previous,$key,$discard):$base;
        }
    }

    static function resolve(string $id,array $r,bool $preview=false,array &$warnings=[],bool $distribution=false): array {
        $ref=&$r['reference'];
        $kept=[];
        foreach ($r['images'] as $image) {
            [, $reason]=Store::mediaDecision($image,false,$distribution);
            if (!$preview && $reason!=='') {
                $warnings[]=['media'=>$image['id'],'message'=>$reason];
                unset($ref['variants'][$image['id']]);
                if (($r['initial']??null)===$image['id']) unset($r['initial']);
                continue;
            }
            $kept[]=$image;
        }
        $r['images']=$kept;
        $films=[];
        foreach (Store::films($ref) as $film) {
            [, $reason]=Store::mediaDecision($film,true,$distribution);
            if (!empty($film['variant'])&&!in_array($film['variant'],array_column($kept,'id'),true)) $reason='Related illustration is unavailable. Review its permissions or change Related setup.';
            if (!$preview && $reason!=='') {
                $warnings[]=['media'=>$film['id'],'message'=>$reason];
                continue;
            }
            $films[]=$film;
        }
        if (isset($ref['films'])) $ref['films']=$films;
        elseif (!$films) unset($ref['radiograph']);

        $base=self::qualified($id,$r,'',$warnings);
        $usesIds=false;
        foreach ($ref['variants']??[] as $key=>$variant) {
            if (empty($ref['chart'])) {unset($ref['variants'][$key]['rows']);continue;}
            $resolved=self::qualified($id,$r,$key,$warnings);
            $patch=[];
            foreach ($base as $rid=>$row) if (!isset($resolved[$rid])) $patch[$rid]=['omit'=>true];
            foreach ($resolved as $rid=>$row) {
                if (!isset($base[$rid])) $patch[$rid]=['added'=>true];
                foreach (self::CELLS as $n=>$cell) if (($base[$rid][$n]??null)!==$row[$n]) $patch[$rid][$cell]=$row[$n];
            }
            if ($patch) {
                $ref['variants'][$key]['rows']=$patch;
                $usesIds=true;
            } else unset($ref['variants'][$key]['rows']);
        }
        if ($base||$usesIds) {
            $ref['chart']['rows']=array_values($base);
            if ($usesIds||isset($ref['chart']['rowIds'])) $ref['chart']['rowIds']=array_keys($base);
        } else unset($ref['chart']);
        unset($r['audit'],$r['desk'],$r['evidence']);
        return $r;
    }

    static function publish(string $id,int $base,array $r): array {
        global $wpdb;
        Store::check(get_option('sr_positions_v') && !get_option('sr_positions_fallback'),'Published database is not active');
        Store::check($wpdb->query('START TRANSACTION')!==false,'Cannot begin publication');
        try {
            $previous=Store::latest(true)[$id]['record']??null;
            self::retain($id,$r,$previous);
            $rev=Store::append($id,$base,'published',$r);
            $active=Store::latest(true)[$id]??null;
            Store::check($active && $active['rev']===$rev && $active['record']==$r,'Publication readback mismatch');
            $warnings=[];
            $effective=self::resolve($id,$active['record'],false,$warnings);
            Store::check((Store::catalog()[$id]??null)==$effective,'Published view does not match this revision');
            foreach ($effective['images'] as $image) {
                $view=Lab::asset($image);
                Store::check($view && $view['id']===$image['id'] && $view['sha256']===$image['sha256'] &&
                    $view['layers']==Lab::geometry($image['layers']),'Published illustration readback failed');
            }
            Store::check($wpdb->query('COMMIT')!==false,'Commit failed');
            return ['rev'=>$rev,'warnings'=>$warnings,'first'=>($effective['initial']??'')?:($effective['images'][0]['id']??'no illustration')];
        } catch (\Throwable $e) { $wpdb->query('ROLLBACK');throw $e; }
    }
}

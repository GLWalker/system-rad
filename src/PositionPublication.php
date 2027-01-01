<?php
declare(strict_types=1);
namespace SystemRad;
use SystemRad\PositionStore as Store;
use SystemRad\PositioningLaboratoryModule as Lab;
defined('ABSPATH') || exit;

// Keep the editorial snapshot intact. Only resolved, structurally valid rows cross into a viewer or dataset.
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

    static function qualified(string $id,array $r,string $key,array &$warnings): array {
        $ref=$r['reference'];
        $chart=$ref['chart']??[];
        $result=[];
        foreach (self::rows($chart,$ref['variants'][$key]['rows']??[]) as $rid=>$row) {
            if (Lab::chart(array_replace($chart,['rows'=>[$row]]))!=='') $result[$rid]=$row;
            else $warnings[]=['scope'=>$key,'row'=>$rid,'message'=>'Check chart title, profile, thickness and numeric values.'];
        }
        return $result;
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
        foreach ($ref['charts']??[] as $cid=>$chart) {
            if (!empty($chart['variant'])&&!in_array($chart['variant'],array_column($kept,'id'),true)) unset($ref['charts'][$cid]);
        }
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
            unset($r['evidence']['verifiedRows']);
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

<?php
declare(strict_types=1);
namespace SystemRad;
use SystemRad\PositionStore as Store;
use SystemRad\PositioningLaboratoryModule as Lab;
defined('ABSPATH') || exit;

// Both current protocols and earlier thickness records use the same table presentation.
final class PositionTechnical {
    const FIELDS='sid oid ir grid aec dependencies alternatives exceptions';
    static function validate(array $charts,array $images): void {
        foreach ($charts as $id=>$c) {
            Store::check(is_string($id)&&preg_match('/^[a-zA-Z][a-zA-Z0-9_-]{0,100}$/D',$id)&&is_array($c),'Invalid chart identity');
            Store::keys($c,'type label variant source context sid grid ir voltageUnit rows');
            Store::check(!array_key_exists('voltageUnit',$c)||in_array($c['voltageUnit'],['kVp','kV'],true),'Choose kVp or kV as printed in the source.');
            Store::check(in_array($c['type']??null,['category','measured'],true)&&Lab::text($c['label']??null),'Enter a chart title and type.');
            foreach (['source','context','sid','grid','ir'] as $key) {
                if (array_key_exists($key,$c)&&$c[$key]!=='') Store::check(Lab::text($c[$key]),"Check chart $key.");
            }
            Store::check(($c['variant']??'')===''||in_array($c['variant'],array_column($images,'id'),true),'Unknown chart illustration.');
            Store::check(is_array($c['rows']??null)&&$c['rows']&&array_values($c['rows'])===$c['rows'],'Add a chart row or remove the chart.');
            if ($c['type']==='measured') {
                Store::check(Lab::chart($c)!=='','Check thickness and numeric chart values.');
                continue;
            }
            $seen=[];
            foreach ($c['rows'] as $r) {
                Store::check(is_array($r)&&array_keys($r)===[0,1,2,3,4]&&Lab::text($r[0]),'Expected category and both range endpoints.');
                $name=strtolower(trim($r[0]));
                Store::check(!isset($seen[$name]),'Repeated patient category.');
                $seen[$name]=true;
                foreach (array_slice($r,1) as $v) Store::check((is_float($v)||is_int($v))&&is_finite($v)&&$v>0&&$v<=150,'Enter positive numeric values up to 150.');
                Store::check($r[1]<=$r[2]&&$r[3]<=$r[4],'Minimum must not exceed maximum.');
            }
        }
    }

    static function table(string $label,string $info,array $columns,string $body): string {
        $headers='';
        foreach ($columns as $column) $headers.='<th scope="col">'.esc_html($column).'</th>';
        return '<section class="pos-chart"><h4 class="wp-block-heading">'.esc_html($label).'</h4>'.$info.
            '<figure class="wp-block-table"><table aria-label="'.esc_attr($label).'"><thead><tr>'.$headers.
            '</tr></thead><tbody>'.$body.'</tbody></table></figure></section>';
    }

    private static function range($low,$high): string {
        return esc_html($low==$high?(string)$low:"{$low}–{$high}");
    }

    static function render(array $charts,string $view): string {
        $html='';
        foreach ($charts as $c) {
            if (!empty($c['variant'])&&$c['variant']!==$view) continue;
            $meta=[];
            foreach (['sid'=>'SID','ir'=>'IR','grid'=>'Grid','context'=>'','source'=>'Source'] as $k=>$label) {
                if (!empty($c[$k])) $meta[]=esc_html(trim($label.' '.$c[$k]));
            }
            $info=$meta?'<p>'.implode(' · ',$meta).'</p>':'';
            if ($c['type']==='measured') {
                $html.=Lab::chart($c,$info);
                continue;
            }
            $body='';
            foreach ($c['rows'] as [$name,$lo,$hi,$min,$max]) {
                $body.='<tr><th scope="row">'.esc_html($name).'</th><td>'.self::range($lo,$hi).'</td><td>'.self::range($min,$max).'</td></tr>';
            }
            $html.=self::table($c['label'],$info,['Patient category',$c['voltageUnit']??'kVp','mAs'],$body);
        }
        return $html;
    }
}

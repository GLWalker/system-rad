(function({blocks,blockEditor,element,components,hooks,i18n},options){
 const h=element.createElement,select=components.SelectControl, __=i18n.__
 const name='system-rad/positioning-laboratory'
 const known=id=>options.some(o=>o.value===id)
 const valid=ids=>Array.isArray(ids)&&ids.length>0&&new Set(ids).size===ids.length&&ids.every(known)
 // Preserve a failed restriction even if the parser discards a mistyped attribute.
 hooks.addFilter('blocks.getBlockAttributes','system-rad/positioning-scope',(attrs,type,html,raw)=>{
  if(type.name!==name)return attrs
  const legacy=!('scope' in raw)&&!('projections' in raw)&&!('start' in raw)
  if(legacy&&(!('projection' in raw)||known(raw.projection)))return attrs
  if(!('projection' in raw)){
   if(raw.scope==='all'&&!('projections' in raw))return attrs
   if(raw.scope==='selected'&&valid(raw.projections))return attrs
  }
  return {...attrs,scope:'invalid'}
 })
 const size={__next40pxDefaultSize:true,__nextHasNoMarginBottom:true}
 blocks.registerBlockType(name,{
  edit({attributes:a,setAttributes}){
   const [query,search]=element.useState('')
   const scope=a.scope===undefined?'selected':a.scope
   const ids=a.scope===undefined?[a.projection]:a.projections
   const selected=scope==='selected',ok=selected&&valid(ids)
   const rows=scope==='all'?options:ok?options.filter(o=>ids.includes(o.value)):[]
   const current=rows.find(o=>o.value===a.start)||rows[0]
   const variant=current?.views.find(v=>v.value===a.initial)
   const update=(mode,values)=>{
    const projections=mode==='selected'?options.filter(o=>values.includes(o.value)).map(o=>o.value):undefined
    const start=projections?.includes(a.start)?a.start:undefined
    const keep=(start||projections?.[0]||options[0]?.value)===current?.value
    setAttributes({scope:mode,projection:undefined,projections,start,initial:keep&&variant?variant.value:'',review:false})
   }
   const message=__('Choose one or more valid projections. The laboratory will stay empty until the selection is valid.','system-rad')
   return h('div',blockEditor.useBlockProps(),
    h(blockEditor.InspectorControls,null,
     h(components.PanelBody,{title:__('Laboratory settings','system-rad')},
      h(components.Flex,{direction:'column',gap:4},
       h(select,{...size,label:__('Projection scope','system-rad'),value:scope,
        options:[...(scope==='invalid'?[{value:'invalid',label:__('Invalid selection','system-rad'),disabled:true}]:[]),
         {value:'all',label:__('All projections','system-rad')},{value:'selected',label:__('Selected projections','system-rad')}],
        onChange:mode=>{search('');update(mode,[])}}),
       selected&&h(components.TextControl,{...size,label:__('Find a division, region or projection','system-rad'),value:query,onChange:search}),
       selected&&h('div',{role:'group','aria-label':__('Projections','system-rad'),style:{maxHeight:'18rem',overflowY:'auto',padding:'4px'}},
        options.filter(o=>o.label.toLowerCase().includes(query.trim().toLowerCase())).map(o=>
         h(components.CheckboxControl,{key:o.value,label:o.label,checked:ok&&ids.includes(o.value),
          onChange:on=>update('selected',on?[...(ok?ids:[]),o.value]:ids.filter(id=>id!==o.value))}))),
       !current&&h(components.Notice,{status:'warning',isDismissible:false},message),
       rows.length>1&&h(select,{...size,label:__('Initial projection','system-rad'),value:current.value,
        options:rows,onChange:start=>setAttributes({start,initial:''})}),
       current?.views.length>1&&h(select,{...size,label:__('Initial illustration','system-rad'),value:variant?.value||'',
        options:[{value:'',label:__('First available','system-rad')},...current.views],onChange:initial=>setAttributes({initial})})
      ))),
    h('strong',null,__('Positioning Laboratory','system-rad')+(current?' · '+current.label:'')),
    h('p',null,!current?message:scope==='all'?__('All projections','system-rad'):rows.map(o=>o.label).join(' / ')),
    current&&!current.views.length&&h('p',null,__('Illustration pending for this projection.','system-rad')))
  },save:()=>null
 })
})(window.wp,window.systemRadPositioningOptions||[])

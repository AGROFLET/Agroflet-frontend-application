<script setup>
import {nextTick,onBeforeUnmount,onMounted,ref,watch} from 'vue';
import {useI18n} from 'vue-i18n';
import L from 'leaflet';
import {useFormatters} from '../../../shared/presentation/composables/use-formatters.js';
const props=defineProps({items:{type:Array,default:()=>[]},selectedId:{type:Number,default:null},height:{type:String,default:'420px'}});
const emit=defineEmits(['select']);
const {t,locale}=useI18n(),{formatDateTime}=useFormatters();
const container=ref(null);let map=null,layerGroup=null;
const PERU_CENTER=[-11.2,-76.2],COLORS={route:'#0B3B60',selectedRoute:'#176B3A',position:'#27AE60',last:'#F39C12',stale:'#5B6676'};
function escapeHtml(text){return String(text??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function render(){
  if(!map)return;layerGroup.clearLayers();const bounds=[];
  for(const item of props.items){
    const selected=item.id===props.selectedId,route=item.route;
    if(route?.isAvailable){
      const from=[route.origin.latitude,route.origin.longitude],to=[route.destination.latitude,route.destination.longitude];
      if(route.hasRoadRoute){
        const layer=L.geoJSON(route.geometry,{style:{color:selected?COLORS.selectedRoute:COLORS.route,weight:selected?4:3,opacity:props.selectedId && !selected ? 0.45 : 0.9}});
        layer.bindTooltip(`${escapeHtml(item.code)} · ${t('tracking.planned-route')}`).on('click',()=>emit('select',item.id)).addTo(layerGroup);
        const b=layer.getBounds();if(b.isValid())bounds.push(b.getSouthWest(),b.getNorthEast());
      }
      L.circleMarker(from,{radius:5,color:COLORS.route,fillColor:'#FFFFFF',fillOpacity:1,weight:2}).bindTooltip(`${t('shipments.fields.origin')}: ${escapeHtml(route.origin.label)}`).addTo(layerGroup);
      L.circleMarker(to,{radius:6,color:COLORS.route,fillColor:COLORS.route,fillOpacity:1,weight:2}).bindTooltip(`${t('shipments.fields.destination')}: ${escapeHtml(route.destination.label)}`).addTo(layerGroup);
      bounds.push(from,to);
    }
    const positions=item.positions||[];
    positions.forEach((p,index)=>{
      const last=index===positions.length-1,stale=p.isStale(),color=last?(stale?COLORS.stale:COLORS.last):COLORS.position;
      const lines=[`<strong>${escapeHtml(item.code)}</strong> · ${t('tracking.reported-position')}`,`${t('tracking.reported-at')}: ${escapeHtml(formatDateTime(p.reportedAt))}`,`${t('tracking.source')}: ${escapeHtml(t(`tracking.sources.${p.source}`))}`,p.note?escapeHtml(p.note):'',last&&stale?`<em>${t('tracking.stale-warning')}</em>`:'',p.isDemo?`<em>${t('tracking.demo-data')}</em>`:''].filter(Boolean);
      L.circleMarker([p.latitude,p.longitude],{radius:last?9:6,color:'#FFFFFF',weight:2,fillColor:color,fillOpacity:1}).bindPopup(lines.join('<br>')).addTo(layerGroup);bounds.push([p.latitude,p.longitude]);
    });
  }
  if(bounds.length)map.fitBounds(bounds,{padding:[32,32],maxZoom:9});else map.setView(PERU_CENTER,6);
}
onMounted(async()=>{await nextTick();map=L.map(container.value,{scrollWheelZoom:false,attributionControl:true}).setView(PERU_CENTER,6);L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);layerGroup=L.layerGroup().addTo(map);render();});
watch(()=>[props.items,props.selectedId,locale.value],render,{deep:true});
onBeforeUnmount(()=>{if(map)map.remove();map=null;});
</script>
<template>
  <figure class="shipment-map">
    <div ref="container" :aria-label="t('tracking.map-label')" :style="{height}" class="shipment-map__canvas" role="region"/>
    <figcaption class="shipment-map__legend">
      <span><span class="legend-line" aria-hidden="true"/> {{ t('tracking.legend.planned-route') }}</span>
      <span><span class="legend-dot legend-dot--position" aria-hidden="true"/> {{ t('tracking.legend.reported-position') }}</span>
      <span><span class="legend-dot legend-dot--last" aria-hidden="true"/> {{ t('tracking.legend.last-position') }}</span>
      <span><span class="legend-dot legend-dot--stale" aria-hidden="true"/> {{ t('tracking.legend.stale-position') }}</span>
    </figcaption>
    <p v-if="items.some(item=>item.route?.status==='unavailable')" class="agf-caption m-0">{{ t('tracking.route-unavailable') }}</p>
    <p class="agf-caption m-0">{{ t('tracking.disclaimer') }}</p>
  </figure>
</template>
<style scoped>
.shipment-map{margin:0;display:flex;flex-direction:column;gap:var(--agf-space-2)}
.shipment-map__canvas{width:100%;border-radius:var(--agf-radius);border:1px solid var(--agf-border);z-index:0;background:#e5eef5}
.shipment-map__legend{display:flex;flex-wrap:wrap;gap:var(--agf-space-4);font-size:.75rem;color:var(--agf-text-muted)}
.shipment-map__legend>span{display:inline-flex;align-items:center;gap:var(--agf-space-1)}
.legend-line{display:inline-block;width:24px;border-top:3px solid #0B3B60}
.legend-dot{display:inline-block;width:12px;height:12px;border-radius:50%;border:2px solid #FFFFFF;box-shadow:0 0 0 1px var(--agf-border)}
.legend-dot--position{background:#27AE60}.legend-dot--last{background:#F39C12}.legend-dot--stale{background:#5B6676}
</style>

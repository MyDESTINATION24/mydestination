/**
 * The page behind TaxiMap (a WebView on Android, an iframe on web). The map
 * provider follows the admin panel (Admin → Map APIs): the Google Maps
 * JavaScript map with the admin's key, or Leaflet + OpenStreetMap when the
 * admin picked OpenStreetMap or no key is set. Kept free of imports so it can
 * be opened on its own for testing.
 */
export const taxiMapHtml = (key: string) => `<!doctype html><html><head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>html,body,#m{margin:0;padding:0;height:100%;width:100%;background:#E6EFEA;font-family:Roboto,sans-serif}
#note{display:none;position:absolute;inset:0;align-items:center;justify-content:center;text-align:center;padding:24px;color:#5B6B63;font-size:13px}
.leaflet-control-attribution{font-size:9px}</style>
</head><body><div id="m"></div><div id="note"></div><script>
var KEY=${JSON.stringify(key)}, map=null, layers=[], pending=null, fitted=false, api=null;
function post(o){var s=JSON.stringify(o);if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(s);else if(window.parent!==window)window.parent.postMessage({__taxiMap:s},'*');}
function note(t){var n=document.getElementById('note');n.textContent=t;n.style.display='flex';}
function ready(){post({type:'ready'});if(pending){var p=pending;pending=null;draw(p);}}
function draw(s){
  if(!map){pending=s;return;}
  api.clear();
  var pts=[];
  (s.markers||[]).forEach(function(m){api.marker(m);pts.push([m.lat,m.lng]);});
  if(s.route&&s.route.length>1){api.route(s.route);pts=pts.concat(s.route);}
  if(s.fit&&pts.length>1) api.fit(pts);
  else if(s.center&&(s.recenter||!fitted)) api.center(s.center,s.zoom);
  fitted=true;
}
window.__draw=function(s){draw(s);};

/* ---- Google ---- */
function initGoogle(){
  map=new google.maps.Map(document.getElementById('m'),{center:{lat:30.3165,lng:78.0322},zoom:13,disableDefaultUI:true,gestureHandling:'greedy',clickableIcons:false});
  map.addListener('idle',function(){var c=map.getCenter();post({type:'center',lat:c.lat(),lng:c.lng()});});
  api={
    clear:function(){layers.forEach(function(l){l.setMap(null);});layers=[];},
    marker:function(m){
      var icon=m.image?{url:m.image,scaledSize:new google.maps.Size(40,40),anchor:new google.maps.Point(20,20)}
        :{path:google.maps.SymbolPath.CIRCLE,scale:m.kind==='me'?7:9,fillColor:m.color,fillOpacity:1,strokeColor:'#fff',strokeWeight:3};
      layers.push(new google.maps.Marker({map:map,position:{lat:m.lat,lng:m.lng},icon:icon,title:m.title||''}));
    },
    route:function(r){layers.push(new google.maps.Polyline({map:map,path:r.map(function(p){return{lat:p[0],lng:p[1]};}),strokeColor:'#1E5B45',strokeWeight:5,strokeOpacity:.9}));},
    fit:function(pts){var b=new google.maps.LatLngBounds();pts.forEach(function(p){b.extend({lat:p[0],lng:p[1]});});map.fitBounds(b,{top:60,right:50,bottom:60,left:50});},
    center:function(c,z){map.setCenter({lat:c[0],lng:c[1]});map.setZoom(z);}
  };
  ready();
}
window.gm_authFailure=function(){note('Map unavailable: the Google Maps key was rejected.');post({type:'error',message:'key rejected'});};

/* ---- OpenStreetMap (Leaflet) ---- */
function initOsm(){
  map=L.map('m',{zoomControl:false,attributionControl:true}).setView([30.3165,78.0322],13);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; OpenStreetMap'}).addTo(map);
  map.on('moveend',function(){var c=map.getCenter();post({type:'center',lat:c.lat,lng:c.lng});});
  api={
    clear:function(){layers.forEach(function(l){map.removeLayer(l);});layers=[];},
    marker:function(m){
      layers.push(m.image
        ?L.marker([m.lat,m.lng],{icon:L.icon({iconUrl:m.image,iconSize:[40,40],iconAnchor:[20,20]}),title:m.title||''}).addTo(map)
        :L.circleMarker([m.lat,m.lng],{radius:m.kind==='me'?7:9,color:'#fff',weight:3,fillColor:m.color,fillOpacity:1}).addTo(map));
    },
    route:function(r){layers.push(L.polyline(r,{color:'#1E5B45',weight:5,opacity:.9}).addTo(map));},
    fit:function(pts){map.fitBounds(pts,{padding:[50,50]});},
    center:function(c,z){map.setView(c,z);}
  };
  ready();
}

function load(src,onload){var s=document.createElement('script');s.src=src;s.async=true;s.onload=onload||null;s.onerror=function(){note('Map could not load. Check your connection.');post({type:'error',message:'load failed'});};document.head.appendChild(s);}
if(KEY){
  window.initGoogle=initGoogle;
  load('https://maps.googleapis.com/maps/api/js?key='+encodeURIComponent(KEY)+'&callback=initGoogle');
} else {
  var css=document.createElement('link');css.rel='stylesheet';css.href='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';document.head.appendChild(css);
  load('https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',initOsm);
}
</script></body></html>`;

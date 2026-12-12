/**
 * The WebView page behind TaxiMap: the Google Maps JavaScript map (no native
 * map, no other providers). Kept free of imports so it can be opened on its own
 * for testing. Without a key it shows a short notice instead of a map.
 */
export const taxiMapHtml = (key: string) => `<!doctype html><html><head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>html,body,#m{margin:0;padding:0;height:100%;width:100%;background:#E6EFEA;font-family:Roboto,sans-serif}
#note{display:none;position:absolute;inset:0;align-items:center;justify-content:center;text-align:center;padding:24px;color:#5B6B63;font-size:13px}</style>
</head><body><div id="m"></div><div id="note"></div><script>
var KEY=${JSON.stringify(key)}, map=null, layers=[], pending=null, fitted=false;
function post(o){window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify(o));}
function note(t){var n=document.getElementById('note');n.textContent=t;n.style.display='flex';}
function clear(){layers.forEach(function(l){l.setMap(null);});layers=[];}
function draw(s){
  if(!map){pending=s;return;}
  clear();
  var b=new google.maps.LatLngBounds(), n=0;
  (s.markers||[]).forEach(function(m){
    var icon=m.image?{url:m.image,scaledSize:new google.maps.Size(40,40),anchor:new google.maps.Point(20,20)}
      :{path:google.maps.SymbolPath.CIRCLE,scale:m.kind==='me'?7:9,fillColor:m.color,fillOpacity:1,strokeColor:'#fff',strokeWeight:3};
    layers.push(new google.maps.Marker({map:map,position:{lat:m.lat,lng:m.lng},icon:icon,title:m.title||''}));
    b.extend({lat:m.lat,lng:m.lng});n++;
  });
  if(s.route&&s.route.length>1){
    var path=s.route.map(function(r){return{lat:r[0],lng:r[1]};});
    layers.push(new google.maps.Polyline({map:map,path:path,strokeColor:'#1E5B45',strokeWeight:5,strokeOpacity:.9}));
    path.forEach(function(p){b.extend(p);n++;});
  }
  if(s.fit&&n>1) map.fitBounds(b,{top:60,right:50,bottom:60,left:50});
  else if(s.center&&(s.recenter||!fitted)){map.setCenter({lat:s.center[0],lng:s.center[1]});map.setZoom(s.zoom);}
  fitted=true;
}
window.__draw=function(s){draw(s);};
function init(){
  map=new google.maps.Map(document.getElementById('m'),{center:{lat:30.3165,lng:78.0322},zoom:13,disableDefaultUI:true,gestureHandling:'greedy',clickableIcons:false});
  map.addListener('idle',function(){var c=map.getCenter();post({type:'center',lat:c.lat(),lng:c.lng()});});
  post({type:'ready'});
  if(pending){var p=pending;pending=null;draw(p);}
}
window.gm_authFailure=function(){note('Map unavailable: the Google Maps key was rejected.');post({type:'error',message:'key rejected'});};
if(KEY){
  var s=document.createElement('script');
  s.src='https://maps.googleapis.com/maps/api/js?key='+encodeURIComponent(KEY)+'&callback=init';
  s.async=true;
  s.onerror=function(){note('Map could not load. Check your connection.');post({type:'error',message:'load failed'});};
  document.head.appendChild(s);
} else {
  note('Map unavailable right now.');
  post({type:'ready'});
}
</script></body></html>`;

import React, { useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { colors } from '@/theme';

/** Plain text from CMS HTML (titles, excerpts). */
export const stripHtml = (html?: string | null) =>
  String(html || '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const doc = (html: string) => `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<style>
  html,body{margin:0;padding:0;background:transparent;font-family:-apple-system,Roboto,sans-serif;color:${colors.text};font-size:15px;line-height:1.6;word-wrap:break-word}
  img,video,iframe{max-width:100%!important;height:auto!important;border-radius:10px}
  table{max-width:100%;border-collapse:collapse} td,th{border:1px solid #e5e7eb;padding:6px}
  a{color:${colors.primary}}
  h1,h2,h3{line-height:1.25}
  *{max-width:100%;box-sizing:border-box}
  #c *{font-family:inherit!important}
  p:empty{display:none}
</style></head><body><div id="c">${html}</div>
<script>
  function send(){window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(String(document.getElementById('c').scrollHeight))}
  window.addEventListener('load',send); setTimeout(send,300); setTimeout(send,1200);
  new MutationObserver(send).observe(document.body,{subtree:true,childList:true,attributes:true});
</script></body></html>`;

/** Renders CMS HTML inline; grows to fit its content and opens links outside. */
export default function HtmlView({ html }: { html?: string | null }) {
  const [height, setHeight] = useState(200);
  if (!html) return null;
  if (Platform.OS === 'web') {
    // Dev preview only.
    return <View>{React.createElement('div', { style: { fontFamily: 'Roboto, -apple-system, sans-serif', fontSize: 15, lineHeight: 1.6, color: colors.text }, dangerouslySetInnerHTML: { __html: html.replace(/font-family:[^;"]*;?/gi, '') } })}</View>;
  }
  return (
    <WebView
      originWhitelist={['*']}
      source={{ html: doc(html) }}
      style={{ height, backgroundColor: 'transparent' }}
      scrollEnabled={false}
      onMessage={(e) => {
        const h = Number(e.nativeEvent.data);
        if (h > 0 && Math.abs(h - height) > 4) setHeight(h + 16);
      }}
      onShouldStartLoadWithRequest={(req) => {
        if (req.url === 'about:blank' || req.url.startsWith('data:')) return true;
        if (req.navigationType === 'click' || /^https?:|^tel:|^mailto:/.test(req.url)) {
          Linking.openURL(req.url).catch(() => {});
          return false;
        }
        return true;
      }}
      setSupportMultipleWindows={false}
    />
  );
}

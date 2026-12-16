package org.corange.lianxu2;

import android.app.*;
import android.content.*;
import android.graphics.Color;
import android.net.Uri;
import android.os.*;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import android.util.Base64;
import java.io.*;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

public final class MainActivity extends Activity {
    private static final int IMPORT=41, EXPORT=42;
    private WebView web;
    private LanSync lan; private volatile JSONObject lanConfig; private android.net.wifi.WifiManager.MulticastLock syncLock;
    private TextView loading;
    private ValueCallback<Uri[]> importCallback;
    private final Handler handler=new Handler(Looper.getMainLooper());
    private String lastError="", exportName;
    private int probeCount;
    private final Runnable releaseSyncScreen=()->getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    private void keepTransferAwake(JSONObject body){if(body==null||!("image".equals(body.optString("method"))||"pull".equals(body.optString("method"))||"offer".equals(body.optString("method"))))return;runOnUiThread(()->{if(isFinishing())return;getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);handler.removeCallbacks(releaseSyncScreen);handler.postDelayed(releaseSyncScreen,45000);});}
    @Override public void onCreate(Bundle saved){
        super.onCreate(saved);String language=getSharedPreferences("host",MODE_PRIVATE).getString("language","");english="en".equals(language)||language.isEmpty()&&!java.util.Locale.getDefault().getLanguage().equals("zh");
        FrameLayout root=new FrameLayout(this);root.setBackgroundColor(Color.rgb(245,245,240));root.setFitsSystemWindows(true);
        web=new WebView(this);web.setBackgroundColor(Color.rgb(245,245,240));root.addView(web,new FrameLayout.LayoutParams(-1,-1));
        loading=new TextView(this);loading.setText(pick("正在打开链序…","Opening lianxu…"));loading.setTextColor(Color.rgb(28,93,80));loading.setBackgroundColor(Color.rgb(245,245,240));loading.setGravity(Gravity.CENTER);loading.setTextSize(17);loading.setPadding(dp(24),dp(24),dp(24),dp(24));root.addView(loading,new FrameLayout.LayoutParams(-1,-1));setContentView(root);
        WebSettings settings=web.getSettings();settings.setJavaScriptEnabled(true);settings.setDomStorageEnabled(true);settings.setDatabaseEnabled(true);settings.setAllowFileAccess(false);settings.setAllowContentAccess(true);settings.setAllowFileAccessFromFileURLs(false);settings.setAllowUniversalAccessFromFileURLs(false);settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);settings.setSupportZoom(true);settings.setBuiltInZoomControls(false);
        lan=new LanSync((kind,value)->syncEvent(kind,value));
        web.addJavascriptInterface(new FileBridge(),"LianxuAndroid");
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request){String url=request.getUrl().toString();if(url.startsWith("file:///android_asset/"))return false;if(url.equals("https://www.zhihu.com/question/19888447/answer/1930799480401293785")||url.equals("https://github.com/KenXiao1/momentum")){try{startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(url)));}catch(Exception e){notifyPage(pick("未找到可打开链接的浏览器","No browser found to open the link"));}}return true;}
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request){String url=request.getUrl().toString();if(url.startsWith("file:///android_asset/")||url.startsWith("data:")||url.startsWith("blob:"))return null;return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream(new byte[0]));}
            @Override public void onPageFinished(WebView view,String url){probeCount=0;probe();}
            @Override public void onReceivedError(WebView view,WebResourceRequest request,WebResourceError error){if(request.isForMainFrame()){lastError=error.getDescription().toString();runOnUiThread(()->{loading.setVisibility(View.VISIBLE);loading.setText(pick("页面没有成功打开。\n请关闭后重新打开链序。\n","The page did not open.\nClose lianxu and open it again.\n")+lastError);});}}
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onConsoleMessage(ConsoleMessage message){if(message.messageLevel()==ConsoleMessage.MessageLevel.ERROR)lastError=message.message()+" @"+message.lineNumber();return true;}
            @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> callback,FileChooserParams params){if(importCallback!=null)importCallback.onReceiveValue(null);importCallback=callback;try{Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT);intent.addCategory(Intent.CATEGORY_OPENABLE);java.util.LinkedHashSet<String> accepted=new java.util.LinkedHashSet<String>();for(String entry:params.getAcceptTypes()){if(entry==null)continue;for(String part:entry.split(",")){String type=part.trim().toLowerCase(java.util.Locale.ROOT);if(type.equals(".zip")){accepted.add("application/zip");accepted.add("application/x-zip-compressed");}else if(type.equals(".json")){accepted.add("application/json");accepted.add("text/plain");}else if(type.startsWith("image/")||type.startsWith("application/"))accepted.add(type);}}if(accepted.isEmpty())accepted.add("application/octet-stream");String[] types=accepted.toArray(new String[0]);intent.setType(types.length==1?types[0]:"*/*");intent.putExtra(Intent.EXTRA_MIME_TYPES,types);intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,params.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE);intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);startActivityForResult(intent,IMPORT);}catch(Exception error){callback.onReceiveValue(null);importCallback=null;notifyPage(pick("无法打开系统文件选择器：","Could not open the file picker: ")+error.getMessage());}return true;}
            @Override public void onPermissionRequest(PermissionRequest request){request.deny();}
        });
        web.loadUrl("file:///android_asset/index.html");
    }
    // The page decides the language; its last choice is kept for the next start.
    private volatile boolean english;
    private String pick(String chinese,String other){return english?other:chinese;}
    private int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
    private void probe(){if(isFinishing())return;web.evaluateJavascript("!!(document.body&&document.body.dataset.ready==='true')",value->{if("true".equals(value)){loading.setVisibility(View.GONE);}else if(probeCount++<20)handler.postDelayed(()->probe(),500);else{loading.setText(pick("链序尚未就绪。\n请关闭后重新打开链序。\n最近错误：","lianxu is not ready.\nClose it and open it again.\nLast error: ")+lastError);}});}
    private void notifyPage(String message){web.evaluateJavascript("window.dispatchEvent(new CustomEvent('lianxu-native-result',{detail:"+JSONObject.quote(message)+"}))",null);Toast.makeText(this,message,Toast.LENGTH_SHORT).show();}
    private void syncEvent(String kind,JSONObject value){runOnUiThread(()->{if(web==null||isFinishing())return;if(kind.equals("request"))keepTransferAwake(value.optJSONObject("body"));JSONObject detail=new JSONObject();LanSync.put(detail,"kind",kind);LanSync.put(detail,"value",value);web.evaluateJavascript("window.dispatchEvent(new CustomEvent('lianxu-sync-native',{detail:"+detail.toString()+"}))",null);});}
    private synchronized void syncStart(JSONObject config)throws Exception{
        lanConfig=config;syncStop();
        java.util.Set<String> preferred=new java.util.HashSet<>();
        android.net.ConnectivityManager connectivity=(android.net.ConnectivityManager)getSystemService(CONNECTIVITY_SERVICE);
        if(connectivity!=null)for(android.net.Network network:connectivity.getAllNetworks()){
            android.net.NetworkCapabilities caps=connectivity.getNetworkCapabilities(network);android.net.LinkProperties links=connectivity.getLinkProperties(network);
            if(caps!=null&&links!=null&&!caps.hasTransport(android.net.NetworkCapabilities.TRANSPORT_VPN)&&(caps.hasTransport(android.net.NetworkCapabilities.TRANSPORT_WIFI)||caps.hasTransport(android.net.NetworkCapabilities.TRANSPORT_ETHERNET))&&links.getInterfaceName()!=null)preferred.add(links.getInterfaceName());
        }
        // A phone hosting a hotspot has a downstream AP interface, but may have
        // no Wi-Fi client Network in ConnectivityManager at all.
        org.json.JSONArray interfaces = new org.json.JSONArray();
        for (String name : preferred) interfaces.put(name);
        config.remove("interface");
        config.put("interfaces", interfaces);
        android.content.SharedPreferences connection=getSharedPreferences("lan-connection",MODE_PRIVATE);config.put("listenPort",connection.getInt("port",0));
        try{if(syncLock==null){android.net.wifi.WifiManager wifi=(android.net.wifi.WifiManager)getApplicationContext().getSystemService(WIFI_SERVICE);if(wifi!=null){syncLock=wifi.createMulticastLock("lianxu-sync");syncLock.setReferenceCounted(false);}}
        if(syncLock!=null&&!syncLock.isHeld())syncLock.acquire();}catch(Exception ignored){}
        try{JSONObject result=lan.start(config);connection.edit().putInt("port",result.getInt("port")).apply();syncEvent("service",result);}catch(Exception e){syncStop();throw e;}
    }
    private synchronized void syncStop(){handler.removeCallbacks(releaseSyncScreen);runOnUiThread(releaseSyncScreen);if(lan!=null)lan.stop();try{if(syncLock!=null&&syncLock.isHeld())syncLock.release();}catch(Exception ignored){}}
    public final class FileBridge {
        @JavascriptInterface public void syncCommand(String raw){String id="";try{if(raw==null||raw.length()>360*1024*1024)throw new IOException(pick("同步消息过大","The sync message is too large"));JSONObject p=new JSONObject(raw);id=p.optString("id");String action=p.optString("action");JSONObject result=new JSONObject();if(action.equals("start")){syncStart(p.getJSONObject("config"));result=lan.info();}else if(action.equals("stop")){lanConfig=null;syncStop();}else if(action.equals("request")){keepTransferAwake(new JSONObject(p.getString("body")));lan.request(id,p.getString("host"),p.getInt("port"),p.optString("epoch"),p.getString("body"));return;}else if(action.equals("reply"))lan.reply(p.getString("requestId"),p.getString("body"));else if(action.equals("share")){final String contents=p.getString("contents"),requestId=id;if(contents.length()>256*1024*1024)throw new IOException(pick("同步包超过256MB","The sync package is larger than 256 MB"));new Thread(()->{try{File dir=new File(getCacheDir(),"sync-share");dir.mkdirs();File f=new File(dir,"sync-"+java.util.UUID.randomUUID().toString().replace("-","")+".lxsync.json");try(FileOutputStream o=new FileOutputStream(f)){o.write(contents.getBytes(StandardCharsets.UTF_8));o.getFD().sync();}runOnUiThread(()->{try{Uri uri=Uri.parse("content://"+getPackageName()+".syncshare/"+f.getName());Intent intent=new Intent(Intent.ACTION_SEND);intent.setType("application/json");intent.putExtra(Intent.EXTRA_STREAM,uri);intent.setClipData(ClipData.newRawUri(pick("链序同步包","lianxu sync package"),uri));intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);startActivity(Intent.createChooser(intent,pick("发送链序同步包","Send lianxu sync package")));syncEvent("response",LanSync.put(LanSync.put(new JSONObject(),"id",requestId),"result",new JSONObject()));}catch(Exception e){syncEvent("response",LanSync.put(LanSync.put(new JSONObject(),"id",requestId),"error",e.getMessage()));}});}catch(Exception e){syncEvent("response",LanSync.put(LanSync.put(new JSONObject(),"id",requestId),"error",e.getMessage()));}},"lianxu-share").start();return;}else throw new IOException(pick("未知同步操作","Unknown sync action"));syncEvent("response",LanSync.put(LanSync.put(new JSONObject(),"id",id),"result",result));}catch(Exception e){syncEvent("response",LanSync.put(LanSync.put(new JSONObject(),"id",id),"error",e.getMessage()));}}

        @JavascriptInterface public void setLanguage(String value){if(!"zh".equals(value)&&!"en".equals(value))return;english="en".equals(value);getSharedPreferences("host",MODE_PRIVATE).edit().putString("language",value).apply();}
        @JavascriptInterface public void setAppearance(String background,boolean dark){
            if(background==null||!background.matches("#[0-9a-fA-F]{6}"))return;
            runOnUiThread(()->{int color=Color.parseColor(background);getWindow().setStatusBarColor(color);getWindow().setNavigationBarColor(color);web.setBackgroundColor(color);loading.setBackgroundColor(color);loading.setTextColor(dark?Color.rgb(226,232,240):Color.rgb(50,65,80));if(web.getParent() instanceof View)((View)web.getParent()).setBackgroundColor(color);int flags=getWindow().getDecorView().getSystemUiVisibility();int light=View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;getWindow().getDecorView().setSystemUiVisibility(dark?flags&~light:flags|light);});
        }

        @JavascriptInterface public void exportBackup(String name,String contents){
            if(contents==null||contents.length()>256*1024*1024){runOnUiThread(()->notifyPage(pick("备份超过256MB容量限制","The backup is larger than 256 MB")));return;}
            runOnUiThread(()->{try{
                if(exportName!=null){notifyPage(pick("请先完成上一次保存","Finish the previous save first"));return;}
                exportName=name==null?pick("链序_备份.json","lianxu_backup.json"):name.replaceAll("[\\\\/:*?\"<>|]","_");
                try(FileOutputStream output=openFileOutput("pending-backup.json",MODE_PRIVATE)){output.write(contents.getBytes(StandardCharsets.UTF_8));output.getFD().sync();}
                Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT);intent.addCategory(Intent.CATEGORY_OPENABLE);intent.setType("application/json");intent.putExtra(Intent.EXTRA_TITLE,exportName);startActivityForResult(intent,EXPORT);
            }catch(Exception error){exportName=null;notifyPage(pick("未能打开保存位置：","Could not open the save location: ")+error.getMessage());}});
        }
        @JavascriptInterface public void exportFile(String name,String mime,String base64){
            if(base64==null||base64.length()>108*1024*1024||!("image/png".equals(mime)||"image/svg+xml".equals(mime))){runOnUiThread(()->notifyPage(pick("不支持的导出文件或文件过大","Unsupported export file, or the file is too large")));return;}
            try{final byte[] bytes=Base64.decode(base64,Base64.DEFAULT);if(bytes.length>256*1024*1024)throw new IOException(pick("文件超过256MB","The file is larger than 256 MB"));runOnUiThread(()->{try{if(exportName!=null){notifyPage(pick("请先完成上一次保存","Finish the previous save first"));return;}exportName=(name==null?pick("链序_国策图","lianxu_policy_tree"):name).replaceAll("[\\\\/:*?\"<>|]","_");try(FileOutputStream output=openFileOutput("pending-backup.json",MODE_PRIVATE)){output.write(bytes);output.getFD().sync();}Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT);intent.addCategory(Intent.CATEGORY_OPENABLE);intent.setType(mime);intent.putExtra(Intent.EXTRA_TITLE,exportName);startActivityForResult(intent,EXPORT);}catch(Exception error){exportName=null;notifyPage(pick("未能打开保存位置：","Could not open the save location: ")+error.getMessage());}});}catch(Exception error){runOnUiThread(()->notifyPage(pick("导出失败：","Export failed: ")+error.getMessage()));}
        }
    }
    @Override protected void onActivityResult(int request,int result,Intent data){super.onActivityResult(request,result,data);
        if(request==IMPORT&&importCallback!=null){Uri[] selected=null;if(result==RESULT_OK&&data!=null){ClipData clip=data.getClipData();if(clip!=null){selected=new Uri[clip.getItemCount()];for(int i=0;i<clip.getItemCount();i++)selected[i]=clip.getItemAt(i).getUri();}else if(data.getData()!=null)selected=new Uri[]{data.getData()};}importCallback.onReceiveValue(selected);importCallback=null;}
        if(request==EXPORT){exportName=null;if(result!=RESULT_OK||data==null||data.getData()==null){deleteFile("pending-backup.json");notifyPage(pick("已取消保存，记录仍在本机","Not saved. Your records are still on this device"));return;}try(InputStream input=openFileInput("pending-backup.json");OutputStream output=getContentResolver().openOutputStream(data.getData(),"w")){if(output==null)throw new IOException(pick("系统未提供文件写入通道","The system did not allow writing the file"));byte[] buffer=new byte[32768];int size;while((size=input.read(buffer))!=-1)output.write(buffer,0,size);output.flush();deleteFile("pending-backup.json");notifyPage(pick("备份已保存到你选择的位置","Saved to the place you chose"));}catch(Exception error){notifyPage(pick("备份保存失败：","Could not save the backup: ")+error.getMessage());}}
    }
    @Override protected void onPause(){super.onPause();syncStop();if(web!=null)web.onPause();}
    @Override protected void onResume(){super.onResume();if(lanConfig!=null&&lan!=null)try{syncStart(lanConfig);}catch(Exception e){syncEvent("status",LanSync.put(new JSONObject(),"message",e.getMessage()));}if(web!=null){web.onResume();web.evaluateJavascript("window.dispatchEvent(new Event('focus'))",null);}}
    @Override public void onBackPressed(){web.evaluateJavascript("!!(window.LianxuBack&&window.LianxuBack())",handled->{if(!"true".equals(handled))new AlertDialog.Builder(this).setTitle(pick("离开链序？","Leave lianxu?")).setMessage(pick("记录已经保存在本机。进行中的计时会按原时间点恢复，回来后仍需结算。","Your records are saved on this device. A running timer continues from its original start time and still needs to be settled when you come back.")).setPositiveButton(pick("离开","Leave"),(d,w)->finish()).setNegativeButton(pick("继续使用","Stay"),null).show();});}
    @Override protected void onDestroy(){handler.removeCallbacksAndMessages(null);if(lan!=null)lan.destroy();try{if(syncLock!=null&&syncLock.isHeld())syncLock.release();}catch(Exception ignored){}if(importCallback!=null)importCallback.onReceiveValue(null);if(web!=null){web.removeJavascriptInterface("LianxuAndroid");web.destroy();}super.onDestroy();}
}

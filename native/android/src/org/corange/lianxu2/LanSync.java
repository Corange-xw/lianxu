package org.corange.lianxu2;

import java.io.*;
import java.net.*;
import java.util.*;
import java.util.concurrent.*;
import java.security.SecureRandom;
import javax.crypto.*;
import javax.crypto.spec.*;
import org.json.*;
import android.util.Base64;

/** Local-only transport. Application content is authenticated and encrypted before leaving the device. */
final class LanSync {
 interface Events { void emit(String kind,JSONObject value); }
 private final Events events;
 private final ExecutorService workers=new ThreadPoolExecutor(4,4,0L,TimeUnit.MILLISECONDS,new ArrayBlockingQueue<Runnable>(16));
 private final Map<String,CompletableFuture<String>> replies=new ConcurrentHashMap<>();
 private final Set<String> nonces=Collections.synchronizedSet(new LinkedHashSet<String>());
 private volatile boolean running;
 private volatile ServerSocket server;
 private DatagramSocket udp;
 private JSONObject config;
 private volatile JSONObject info;
 private byte[] master;
 private volatile List<LanNetwork.Address> lanAddresses=Collections.emptyList();private volatile boolean loopbackOnly;
 private String networkSignature = "";
 private int networkRevision;
 private static final int DISCOVERY=43187,LIMIT=32*1024*1024;
 LanSync(Events e){events=e;}
 static JSONObject obj(){return new JSONObject();}
 static JSONObject put(JSONObject o,String k,Object v){try{o.put(k,v);}catch(Exception ignored){}return o;}
 private static byte[] random(int size){byte[] b=new byte[size];new SecureRandom().nextBytes(b);return b;}
 private static String hex(byte[] b){StringBuilder s=new StringBuilder();for(byte x:b)s.append(String.format(java.util.Locale.ROOT,"%02x",x&255));return s.toString();}
 private static byte[] unhex(String s)throws Exception{if(!s.matches("[a-fA-F0-9]{64}"))throw new IOException("配对密钥无效");byte[] b=new byte[32];for(int i=0;i<32;i++)b[i]=(byte)Integer.parseInt(s.substring(i*2,i*2+2),16);return b;}
 private static byte[] mac(byte[] key,byte[] bytes)throws Exception{Mac h=Mac.getInstance("HmacSHA256");h.init(new SecretKeySpec(key,"HmacSHA256"));return h.doFinal(bytes);}
 private static byte[] join(byte[] a,byte[] b){byte[] r=Arrays.copyOf(a,a.length+b.length);System.arraycopy(b,0,r,a.length,b.length);return r;}
 static String encrypt(String text,byte[] secret)throws Exception{byte[] enc=mac(secret,"lianxu-encryption-v1".getBytes("UTF-8")),auth=mac(secret,"lianxu-auth-v1".getBytes("UTF-8")),iv=random(16);Cipher c=Cipher.getInstance("AES/CBC/PKCS5Padding");c.init(Cipher.ENCRYPT_MODE,new SecretKeySpec(enc,"AES"),new IvParameterSpec(iv));byte[] bytes=c.doFinal(text.getBytes("UTF-8"));JSONObject r=obj();r.put("iv",Base64.encodeToString(iv,Base64.NO_WRAP));r.put("ct",Base64.encodeToString(bytes,Base64.NO_WRAP));r.put("mac",Base64.encodeToString(mac(auth,join(iv,bytes)),Base64.NO_WRAP));return r.toString();}
 static String decrypt(String text,byte[] secret)throws Exception{JSONObject r=new JSONObject(text);byte[] iv=Base64.decode(r.getString("iv"),Base64.DEFAULT),bytes=Base64.decode(r.getString("ct"),Base64.DEFAULT),signature=Base64.decode(r.getString("mac"),Base64.DEFAULT);if(iv.length!=16||!java.security.MessageDigest.isEqual(signature,mac(mac(secret,"lianxu-auth-v1".getBytes("UTF-8")),join(iv,bytes))))throw new IOException("配对码不匹配或消息校验失败");Cipher c=Cipher.getInstance("AES/CBC/PKCS5Padding");c.init(Cipher.DECRYPT_MODE,new SecretKeySpec(mac(secret,"lianxu-encryption-v1".getBytes("UTF-8")),"AES"),new IvParameterSpec(iv));return new String(c.doFinal(bytes),"UTF-8");}
 static boolean local(InetAddress a){return a instanceof Inet4Address&&(a.isSiteLocalAddress()||a.isLoopbackAddress()||a.isLinkLocalAddress());}
 static byte[] read(DataInputStream in)throws Exception{int length=in.readInt();if(length<1||length>LIMIT)throw new IOException("同步消息超过32MB");byte[] b=new byte[length];in.readFully(b);return b;}
 static void write(DataOutputStream out,String value)throws Exception{byte[] b=value.getBytes("UTF-8");if(b.length>LIMIT)throw new IOException("同步消息超过32MB");out.writeInt(b.length);out.write(b);out.flush();}
 synchronized JSONObject start(JSONObject cfg)throws Exception{
  stop();master=unhex(cfg.getString("secret"));config=new JSONObject(cfg.toString());String dataset=cfg.getString("datasetId"),device=cfg.getString("deviceId");if(!dataset.matches("[a-f0-9]{32}")||!device.matches("[a-f0-9]{32}"))throw new IOException("资料库身份无效");
  loopbackOnly=cfg.optBoolean("testLoopback",false);Set<String> allowed=new LinkedHashSet<>();JSONArray wanted=cfg.optJSONArray("interfaces");if(wanted!=null)for(int i=0;i<wanted.length();i++)allowed.add(wanted.getString(i));else if(!cfg.optString("interface","").isEmpty())allowed.add(cfg.getString("interface"));
  List<LanNetwork.Address> selected = loopbackOnly ? Collections.emptyList() : LanNetwork.discover(allowed);
  lanAddresses = Collections.unmodifiableList(new ArrayList<>(selected));
  networkSignature = LanNetwork.signature(selected);
  networkRevision = 0;
  int preferred=cfg.optInt("listenPort",0);if(preferred<0||preferred>65535)preferred=0;server=new ServerSocket();server.setReuseAddress(true);try{server.bind(new InetSocketAddress(loopbackOnly?InetAddress.getLoopbackAddress():null,preferred),16);}catch(IOException e){server.close();server=new ServerSocket();server.setReuseAddress(true);server.bind(new InetSocketAddress(loopbackOnly?InetAddress.getLoopbackAddress():null,0),16);}server.setSoTimeout(1500);running=true;
  info=obj();info.put("lx",1);info.put("datasetId",dataset);info.put("deviceId",device);String name=cfg.optString("name","我的设备");info.put("name",name.substring(0,Math.min(40,name.length())));info.put("port",server.getLocalPort());info.put("epoch",hex(random(16)));info.put("addresses",addressList(selected,loopbackOnly));info.put("subnets",subnetList(selected));info.put("networkRevision",networkRevision);
  try{if(loopbackOnly)throw new IOException("本机隔离测试不启用广播");udp=new DatagramSocket(null);udp.setReuseAddress(true);udp.bind(new InetSocketAddress(DISCOVERY));udp.setBroadcast(true);udp.setSoTimeout(1500);}catch(Exception e){if(udp!=null)udp.close();udp=null;events.emit("status",put(obj(),"message","自动发现不可用，可手动添加手机的连接地址"));}
  final ServerSocket listener=server;final DatagramSocket discovery=udp;final byte[] key=master.clone();final String epoch=info.getString("epoch");final boolean isolated=loopbackOnly;
  new Thread(()->acceptLoop(listener,key,epoch,isolated),"lianxu-lan-server").start();
  if(discovery!=null)new Thread(()->receiveLoop(discovery,dataset,device),"lianxu-lan-discovery").start();
  if(!isolated)new Thread(()->beaconLoop(listener,allowed),"lianxu-lan-beacon").start();
  return new JSONObject(info.toString());
 }
 private void acceptLoop(ServerSocket socket,byte[] secret,String epoch,boolean isolated){while(running&&!socket.isClosed())try{Socket client=socket.accept();boolean bound=isolated?client.getLocalAddress().isLoopbackAddress():lanAddresses.stream().anyMatch(a->a.ip.equals(client.getLocalAddress()));if(!local(client.getInetAddress())||!bound){client.close();continue;}try{workers.execute(()->serve(client,secret,epoch));}catch(RejectedExecutionException full){client.close();}}catch(SocketTimeoutException ignored){}catch(Exception e){if(!socket.isClosed())break;}}
 private void serve(Socket client,byte[] secret,String epoch){String requestId=hex(random(16));try(Socket s=client){s.setSoTimeout(30000);String wire=new String(read(new DataInputStream(s.getInputStream())),"UTF-8");if(wire.equals("{\"info\":true}")){write(new DataOutputStream(s.getOutputStream()),info.toString());return;}JSONObject p=new JSONObject(decrypt(wire,secret));String nonce=p.getString("nonce");if(!epoch.equals(p.getString("epoch"))||!nonce.matches("[a-f0-9]{32}"))throw new IOException("连接已更新，请重新发现设备");synchronized(nonces){if(nonces.contains(nonce))throw new IOException("重复网络请求");if(nonces.size()>=65536)throw new IOException("请重新开启同步连接");nonces.add(nonce);}CompletableFuture<String> result=new CompletableFuture<>();replies.put(requestId,result);JSONObject event=obj();event.put("id",requestId);event.put("body",p.getJSONObject("body"));event.put("host",s.getInetAddress().getHostAddress());events.emit("request",event);String response=result.get(25,TimeUnit.SECONDS);write(new DataOutputStream(s.getOutputStream()),encrypt(response,secret));}catch(Exception ignored){}finally{replies.remove(requestId);}}
 void reply(String id,String body){CompletableFuture<String> f=replies.get(id);if(f!=null)f.complete(body);}
 private Socket connect(InetAddress target,int port)throws Exception{
  Socket socket=new Socket();try{InetAddress source;if(loopbackOnly){if(!target.isLoopbackAddress())throw new IOException("测试连接仅允许本机");source=InetAddress.getLoopbackAddress();}else{LanNetwork.Address address=LanNetwork.sourceFor(lanAddresses,target);if(address==null)throw new IOException("设备不在当前热点或Wi-Fi网段，请检查连接地址");source=address.ip;}socket.bind(new InetSocketAddress(source,0));socket.connect(new InetSocketAddress(target,port),5000);socket.setSoTimeout(30000);return socket;}catch(Exception e){socket.close();throw e;}
 }
 private String probeEpoch(InetAddress target,int port)throws Exception{
  try(Socket probe=connect(target,port)){probe.setSoTimeout(5000);write(new DataOutputStream(probe.getOutputStream()),"{\"info\":true}");JSONObject found=new JSONObject(new String(read(new DataInputStream(probe.getInputStream())),"UTF-8"));if(!found.optString("datasetId").equals(config.getString("datasetId")))throw new IOException("对方属于另一个资料库");return found.getString("epoch");}
 }
 private JSONObject exchange(InetAddress target,int port,String epoch,String body,byte[] secret)throws Exception{
  try(Socket socket=connect(target,port)){JSONObject p=obj();p.put("nonce",hex(random(16)));p.put("epoch",epoch);p.put("body",new JSONObject(body));write(new DataOutputStream(socket.getOutputStream()),encrypt(p.toString(),secret));return new JSONObject(decrypt(new String(read(new DataInputStream(socket.getInputStream())),"UTF-8"),secret));}
 }
 void request(String id,String host,int port,String epoch,String body){workers.submit(()->{JSONObject event=put(obj(),"id",id);try{
  if(!running||master==null)throw new IOException("本机同步连接已暂停，请回到链序前台");InetAddress target=InetAddress.getByName(host);if(!local(target)||port<1||port>65535)throw new IOException("只允许局域网地址");byte[] secret=master.clone();String session=epoch.isEmpty()?probeEpoch(target,port):epoch;
  for(int attempt=0;attempt<2;attempt++)try{event.put("result",exchange(target,port,session,body,secret));event.put("epoch",session);break;}catch(EOFException closed){if(attempt==0){String fresh=probeEpoch(target,port);if(!fresh.equals(session)){session=fresh;continue;}}throw new EOFException("对方已中断连接，请保持手机和本机链序在前台");}
 }catch(Exception e){String message=e.getMessage();String code=e instanceof EOFException?"PEER_DISCONNECTED":e instanceof ConnectException||e instanceof NoRouteToHostException?"UNREACHABLE":e instanceof SocketTimeoutException?"CONNECTION_TIMEOUT":e instanceof SocketException?"CONNECTION_LOST":"SYNC_ERROR";if(message!=null&&message.contains("本机同步连接已暂停"))code="LOCAL_PAUSED";if(message!=null&&message.contains("配对码不匹配"))code="AUTHENTICATION_ERROR";put(event,"code",code);put(event,"error",message==null?"连接中断，请让手机回到链序前台后继续":message);}events.emit("response",event);});}
 private static JSONArray addressList(List<LanNetwork.Address> selected, boolean isolated) {
  Set<String> unique = new TreeSet<>();
  for (LanNetwork.Address address : selected) unique.add(address.ip.getHostAddress());
  if (isolated) unique.add(InetAddress.getLoopbackAddress().getHostAddress());
  JSONArray ips = new JSONArray();
  for (String ip : unique) ips.put(ip);
  return ips;
 }
 private static JSONArray subnetList(List<LanNetwork.Address> selected) throws JSONException {
  JSONArray subnets = new JSONArray();
  for (LanNetwork.Address address : selected) subnets.put(obj().put("ip",address.ip.getHostAddress()).put("prefix",address.prefix));
  return subnets;
 }
 private synchronized void refreshNetwork(ServerSocket listener, List<LanNetwork.Address> selected) throws Exception {
  String signature = LanNetwork.signature(selected);
  if (!running || listener != server || networkSignature.equals(signature)) return;
  JSONObject updated = new JSONObject(info.toString());
  updated.put("addresses", addressList(selected, false));
  updated.put("subnets", subnetList(selected));
  updated.put("networkRevision", ++networkRevision);
  lanAddresses = Collections.unmodifiableList(new ArrayList<>(selected));
  networkSignature = signature;
  info = updated;
  events.emit("service", updated);
 }
 private void receiveLoop(DatagramSocket socket, String dataset, String device) {
  byte[] data = new byte[4096];
  while (running && !socket.isClosed()) try {
   DatagramPacket packet = new DatagramPacket(data, data.length);
   socket.receive(packet);
   if (socket.isClosed()) break;
   LanNetwork.Address source = LanNetwork.sourceFor(lanAddresses, packet.getAddress());
   if (!local(packet.getAddress()) || source == null) continue;
   JSONObject value = new JSONObject(new String(packet.getData(),0,packet.getLength(),"UTF-8"));
   if (value.optInt("lx") != 1 || !dataset.equals(value.optString("datasetId"))) continue;
   String peerId = value.optString("deviceId"), epoch = value.optString("epoch");
   int port = value.optInt("port");
   if (device.equals(peerId) || !peerId.matches("[a-f0-9]{32}") || !epoch.matches("[a-f0-9]{32}") || port < 1 || port > 65535) continue;
   if (value.optBoolean("probe",false)) {
    byte[] reply = info.toString().getBytes("UTF-8");
    try (DatagramSocket sender = new DatagramSocket(new InetSocketAddress(source.ip,0))) {
     sender.send(new DatagramPacket(reply, reply.length, packet.getAddress(), packet.getPort()));
    } catch (IOException ignored) { }
   }
   String name = value.optString("name","配对设备");
   JSONObject peer = obj();
   peer.put("lx",1).put("datasetId",dataset).put("deviceId",peerId).put("epoch",epoch).put("port",port)
    .put("name",name.substring(0,Math.min(40,name.length()))).put("host",packet.getAddress().getHostAddress());
   events.emit("peer",peer);
  } catch (Exception ignored) { }
 }
 private void beaconLoop(ServerSocket listener, Set<String> preferred) {
  while (running && listener == server) {
   try {
    refreshNetwork(listener, LanNetwork.discover(preferred));
    byte[] bytes = info.toString().getBytes("UTF-8");
    for (LanNetwork.Address address : lanAddresses) {
     if (!running || listener != server) break;
     InetAddress broadcast = LanNetwork.broadcast(address);
     if (broadcast == null) continue;
     try (DatagramSocket sender = new DatagramSocket(new InetSocketAddress(address.ip,0))) {
      sender.setBroadcast(true);
      sender.send(new DatagramPacket(bytes,bytes.length,broadcast,DISCOVERY));
     } catch (IOException ignored) { }
    }
   } catch (Exception ignored) { }
   try { Thread.sleep(4000); }
   catch (InterruptedException stopped) { return; }
  }
 }
 synchronized void stop(){running=false;if(server!=null)try{server.close();}catch(Exception ignored){}if(udp!=null)udp.close();server=null;udp=null;for(CompletableFuture<String> f:replies.values())f.complete("{\"error\":\"设备暂时离开前台，请稍后重试\",\"code\":\"PEER_PAUSED\"}");replies.clear();nonces.clear();}
 void destroy(){stop();workers.shutdownNow();}
 JSONObject info(){return info==null?obj():info;}
}

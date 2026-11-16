using System;using System.IO;using System.Text;using System.Linq;using System.Net;using System.Net.Sockets;using System.Net.NetworkInformation;using System.Collections.Generic;using System.Collections.Concurrent;using System.Threading;using System.Threading.Tasks;using System.Security.Cryptography;using System.Web.Script.Serialization;using System.Text.RegularExpressions;

internal sealed class LocalSyncTransport:IDisposable {
 readonly Action<string,object> emit;JavaScriptSerializer Json{get{return new JavaScriptSerializer{MaxJsonLength=40*1024*1024};}}
 readonly ConcurrentDictionary<string,TaskCompletionSource<string>> replies=new ConcurrentDictionary<string,TaskCompletionSource<string>>();
 readonly HashSet<string> nonces=new HashSet<string>();readonly SemaphoreSlim slots=new SemaphoreSlim(6);
 readonly object networkGate = new object();
 volatile bool running;
 TcpListener server;
 UdpClient udp;
 byte[] master;
 volatile Dictionary<string,object> info = new Dictionary<string,object>();
 volatile LanAddress[] addresses = new LanAddress[0];
 string networkSignature = "";
 int networkRevision;
 const int Discovery=43187,Limit=32*1024*1024;
 internal LocalSyncTransport(Action<string,object> callback){emit=callback;}
 static byte[] Random(int n){byte[] b=new byte[n];using(var r=RandomNumberGenerator.Create())r.GetBytes(b);return b;}
 static string Hex(byte[] bytes){return BitConverter.ToString(bytes).Replace("-","").ToLowerInvariant();}
 static byte[] Key(string s){if(!Regex.IsMatch(s??"","^[a-fA-F0-9]{64}$"))throw new Exception("配对密钥无效");return Enumerable.Range(0,32).Select(i=>Convert.ToByte(s.Substring(i*2,2),16)).ToArray();}
 static byte[] Mac(byte[] key,byte[] bytes){using(var h=new HMACSHA256(key))return h.ComputeHash(bytes);}
 internal static string Encrypt(string text,byte[] secret){byte[] iv=Random(16),enc=Mac(secret,Encoding.UTF8.GetBytes("lianxu-encryption-v1")),auth=Mac(secret,Encoding.UTF8.GetBytes("lianxu-auth-v1")),data;using(var aes=Aes.Create()){aes.Key=enc;aes.IV=iv;aes.Mode=CipherMode.CBC;aes.Padding=PaddingMode.PKCS7;using(var t=aes.CreateEncryptor()){var b=Encoding.UTF8.GetBytes(text);data=t.TransformFinalBlock(b,0,b.Length);}}return new JavaScriptSerializer{MaxJsonLength=40*1024*1024}.Serialize(new{iv=Convert.ToBase64String(iv),ct=Convert.ToBase64String(data),mac=Convert.ToBase64String(Mac(auth,iv.Concat(data).ToArray()))});}
 internal static string Decrypt(string text,byte[] secret){var p=new JavaScriptSerializer{MaxJsonLength=40*1024*1024}.Deserialize<Dictionary<string,object>>(text);byte[] iv=Convert.FromBase64String(Convert.ToString(p["iv"])),data=Convert.FromBase64String(Convert.ToString(p["ct"])),actual=Convert.FromBase64String(Convert.ToString(p["mac"])),expected=Mac(Mac(secret,Encoding.UTF8.GetBytes("lianxu-auth-v1")),iv.Concat(data).ToArray());int diff=actual.Length^expected.Length;for(int i=0;i<expected.Length;i++)diff|=expected[i]^(i<actual.Length?actual[i]:0);if(iv.Length!=16||diff!=0)throw new Exception("配对码不匹配或消息校验失败");using(var aes=Aes.Create()){aes.Key=Mac(secret,Encoding.UTF8.GetBytes("lianxu-encryption-v1"));aes.IV=iv;aes.Mode=CipherMode.CBC;aes.Padding=PaddingMode.PKCS7;using(var t=aes.CreateDecryptor())return Encoding.UTF8.GetString(t.TransformFinalBlock(data,0,data.Length));}}
 static bool Local(IPAddress a){var b=a.GetAddressBytes();return a.AddressFamily==AddressFamily.InterNetwork&&(IPAddress.IsLoopback(a)||b[0]==10||b[0]==192&&b[1]==168||b[0]==172&&b[1]>=16&&b[1]<=31||b[0]==169&&b[1]==254);}
 static string Read(Stream s){byte[] h=Exact(s,4);int n=IPAddress.NetworkToHostOrder(BitConverter.ToInt32(h,0));if(n<1||n>Limit)throw new Exception("同步消息超过32MB");return Encoding.UTF8.GetString(Exact(s,n));}
 static byte[] Exact(Stream s,int n){byte[] b=new byte[n];for(int p=0;p<n;){int size=s.Read(b,p,n-p);if(size<1)throw new IOException("连接已断开");p+=size;}return b;}
 static void Write(Stream s,string v){var b=Encoding.UTF8.GetBytes(v);if(b.Length>Limit)throw new Exception("同步消息超过32MB");var h=BitConverter.GetBytes(IPAddress.HostToNetworkOrder(b.Length));s.Write(h,0,4);s.Write(b,0,b.Length);s.Flush();}
 internal Dictionary<string,object> Start(Dictionary<string,object> config){Stop();master=Key(Convert.ToString(config["secret"]));string dataset=Convert.ToString(config["datasetId"]),device=Convert.ToString(config["deviceId"]);if(!Regex.IsMatch(dataset,"^[a-f0-9]{32}$")||!Regex.IsMatch(device,"^[a-f0-9]{32}$"))throw new Exception("资料库身份无效");bool loopback=config.ContainsKey("testLoopback")&&Convert.ToBoolean(config["testLoopback"]);server=new TcpListener(loopback?IPAddress.Loopback:IPAddress.Any,0);server.Start();running=true;addresses=loopback?new LanAddress[0]:ReadLanAddresses();networkSignature=Signature(addresses);networkRevision=0;string name=Convert.ToString(config["name"]);if(name.Length>40)name=name.Substring(0,40);info=new Dictionary<string,object>{{"lx",1},{"datasetId",dataset},{"deviceId",device},{"name",name},{"port",((IPEndPoint)server.LocalEndpoint).Port},{"epoch",Hex(Random(16))},{"addresses",AddressList(addresses)},{"subnets",SubnetList(addresses)},{"networkRevision",networkRevision}};
  try{if(loopback)throw new Exception("本机隔离测试不启用广播");udp=new UdpClient();udp.Client.SetSocketOption(SocketOptionLevel.Socket,SocketOptionName.ReuseAddress,true);udp.Client.Bind(new IPEndPoint(IPAddress.Any,Discovery));udp.EnableBroadcast=true;udp.Client.ReceiveTimeout=1500;}catch{if(udp!=null)udp.Close();udp=null;emit("status",new{message="自动发现不可用，可手动添加设备地址"});}
  var listener=server;var key=(byte[])master.Clone();string epoch=Convert.ToString(info["epoch"]);Task.Run(()=>Accept(listener,key,epoch));if(udp!=null){var discovery=udp;Task.Run(()=>Receive(discovery,dataset,device));}if(!loopback)Task.Run(()=>Beacon(listener,dataset,device));return info;
 }
 async Task Accept(TcpListener listener,byte[] key,string epoch){while(running&&listener==server)try{var client=await listener.AcceptTcpClientAsync();if(!Local(((IPEndPoint)client.Client.RemoteEndPoint).Address)||!slots.Wait(0)){client.Close();continue;}ThreadPool.QueueUserWorkItem(_=>{try{Serve(client,key,epoch);}finally{slots.Release();}});}catch{break;}}
 void Serve(TcpClient client,byte[] key,string epoch){string id=Hex(Random(16));try{using(client){client.ReceiveTimeout=30000;client.SendTimeout=30000;var stream=client.GetStream();string wire=Read(stream);if(wire=="{\"info\":true}"){Write(stream,Json.Serialize(info));return;}var p=Json.Deserialize<Dictionary<string,object>>(Decrypt(wire,key));string nonce=Convert.ToString(p["nonce"]);if(Convert.ToString(p["epoch"])!=epoch||!Regex.IsMatch(nonce,"^[a-f0-9]{32}$"))throw new Exception("连接已更新");lock(nonces){if(nonces.Contains(nonce))throw new Exception("重复请求");if(nonces.Count>=65536)throw new Exception("请重新开启同步连接");nonces.Add(nonce);}var reply=new TaskCompletionSource<string>();replies[id]=reply;emit("request",new{id=id,host=((IPEndPoint)client.Client.RemoteEndPoint).Address.ToString(),body=p["body"]});if(!reply.Task.Wait(25000))throw new Exception("另一端未响应，请确认已打开链序");Write(stream,Encrypt(reply.Task.Result,key));}}catch{}finally{TaskCompletionSource<string> ignored;replies.TryRemove(id,out ignored);}}
 internal void Reply(string id,string body){TaskCompletionSource<string> p;if(replies.TryGetValue(id,out p))p.TrySetResult(body);}
 string ProbeEpoch(IPAddress target,int port){using(var probe=Connect(target,port)){probe.ReceiveTimeout=5000;Write(probe.GetStream(),"{\"info\":true}");var found=Json.Deserialize<Dictionary<string,object>>(Read(probe.GetStream()));if(Convert.ToString(found["datasetId"])!=Convert.ToString(info["datasetId"]))throw new Exception("对方属于另一个资料库");return Convert.ToString(found["epoch"]);}}
 object Exchange(IPAddress target,int port,string epoch,string body,byte[] key){using(var client=Connect(target,port)){Write(client.GetStream(),Encrypt(Json.Serialize(new{nonce=Hex(Random(16)),epoch=epoch,body=Json.DeserializeObject(body)}),key));return Json.DeserializeObject(Decrypt(Read(client.GetStream()),key));}}
 internal void Request(string id,string host,int port,string epoch,string body){Task.Run(()=>{try{
  if(!running||master==null)throw new Exception("本机同步连接已暂停，请回到链序前台");IPAddress target;if(!IPAddress.TryParse(host,out target)||!Local(target)||port<1||port>65535)throw new Exception("只允许局域网地址");var key=(byte[])master.Clone();string session=String.IsNullOrEmpty(epoch)?ProbeEpoch(target,port):epoch;object result=null;
  for(int attempt=0;attempt<2;attempt++)try{result=Exchange(target,port,session,body,key);break;}catch(IOException closed){var socketError=closed.InnerException as SocketException;if(socketError!=null&&socketError.SocketErrorCode==SocketError.TimedOut)throw new TimeoutException("读取超时，请保持手机和本机链序在前台");if(attempt==0){string fresh=ProbeEpoch(target,port);if(fresh!=session){session=fresh;continue;}}throw new IOException("对方已中断连接，请保持手机和本机链序在前台");}
  emit("response",new{id=id,result=result,epoch=session});
 }catch(Exception e){string code=e is SocketException?"UNREACHABLE":e is IOException?"PEER_DISCONNECTED":"SYNC_ERROR";if(e.Message.Contains("本机同步连接已暂停"))code="LOCAL_PAUSED";if(e is TimeoutException||e.Message.Contains("连接超时"))code="CONNECTION_TIMEOUT";if(e.Message.Contains("配对码不匹配"))code="AUTHENTICATION_ERROR";emit("response",new{id=id,error=e.Message,code=code});}});}
 TcpClient Connect(IPAddress ip, int port) {
  var source = SourceFor(addresses, ip);
  var client = source == null ? new TcpClient() : new TcpClient(new IPEndPoint(source.Ip, 0));
  try {
   var pending = client.BeginConnect(ip, port, null, null);
   using (var ready = pending.AsyncWaitHandle) {
    if (!ready.WaitOne(5000)) throw new TimeoutException("连接超时，请确认两端已打开且网络可互访");
    client.EndConnect(pending);
   }
   client.ReceiveTimeout = 30000;
   client.SendTimeout = 30000;
   return client;
  } catch { client.Close(); throw; }
 }

 internal sealed class LanAddress {
  internal readonly string InterfaceId;
  internal readonly IPAddress Ip, Mask;
  internal readonly int Prefix;
  internal LanAddress(string id, IPAddress ip, IPAddress mask) {
   InterfaceId = id; Ip = ip; Mask = mask;
   foreach (byte octet in mask.GetAddressBytes())
    for (int bit = 0; bit < 8; bit++) if ((octet & (1 << bit)) != 0) Prefix++;
  }
  internal bool Contains(IPAddress peer) {
   if (Prefix == 0 || peer.AddressFamily != AddressFamily.InterNetwork) return false;
   byte[] local = Ip.GetAddressBytes(), other = peer.GetAddressBytes(), mask = Mask.GetAddressBytes();
   for (int i = 0; i < 4; i++) if ((local[i] & mask[i]) != (other[i] & mask[i])) return false;
   return true;
  }
  internal IPAddress Broadcast() {
   if (Prefix < 1 || Prefix > 30) return null;
   byte[] bytes = Ip.GetAddressBytes(), mask = Mask.GetAddressBytes();
   for (int i = 0; i < 4; i++) bytes[i] = (byte)(bytes[i] | (~mask[i] & 255));
   return new IPAddress(bytes);
  }
 }

 internal static bool IsLanInterface(NetworkInterfaceType type, string name, string description) {
  return type != NetworkInterfaceType.Tunnel && type != NetworkInterfaceType.Loopback && type != NetworkInterfaceType.Ppp &&
   !Regex.IsMatch((name ?? "") + " " + (description ?? ""), @"\b(?:vpn|tun|tap|tunnel|wintun|wireguard|flclash)\b", RegexOptions.IgnoreCase);
 }
 static LanAddress[] ReadLanAddresses() {
  var found = new List<LanAddress>();
  foreach (var adapter in NetworkInterface.GetAllNetworkInterfaces()) {
   if (adapter.OperationalStatus != OperationalStatus.Up || !IsLanInterface(adapter.NetworkInterfaceType, adapter.Name, adapter.Description)) continue;
   try {
    foreach (var address in adapter.GetIPProperties().UnicastAddresses)
     if (Local(address.Address) && !IPAddress.IsLoopback(address.Address) && address.IPv4Mask != null)
      found.Add(new LanAddress(adapter.Id, address.Address, address.IPv4Mask));
   } catch (NetworkInformationException) { }
  }
  return found.ToArray();
 }
 internal static LanAddress SourceFor(IEnumerable<LanAddress> candidates, IPAddress peer) {
  return candidates.Where(address => address.Contains(peer)).OrderByDescending(address => address.Prefix).FirstOrDefault();
 }
 internal static string Signature(IEnumerable<LanAddress> network) {
  return String.Join("|", network.Select(a => a.InterfaceId + "/" + a.Ip + "/" + a.Prefix).OrderBy(a => a, StringComparer.Ordinal));
 }
 static string[] AddressList(IEnumerable<LanAddress> network) {
  return network.Select(a => a.Ip.ToString()).Distinct().OrderBy(ip => ip, StringComparer.Ordinal).ToArray();
 }
 static object[] SubnetList(IEnumerable<LanAddress> network) {
  return network.Select(a => (object)new {ip=a.Ip.ToString(), prefix=a.Prefix}).ToArray();
 }
 Dictionary<string,object> RefreshNetwork(TcpListener listener) {
  var current = ReadLanAddresses();
  string signature = Signature(current);
  Dictionary<string,object> updated;
  lock (networkGate) {
   if (!running || listener != server || signature == networkSignature) return info;
   addresses = current;
   networkSignature = signature;
   updated = new Dictionary<string,object>(info);
   updated["addresses"] = AddressList(current);
   updated["subnets"] = SubnetList(current);
   updated["networkRevision"] = ++networkRevision;
   info = updated;
   emit("service", updated);
  }
  return updated;
 }

 void ReadDiscovery(byte[] bytes, IPEndPoint remote, string dataset, string device, bool allowReply) {
  var source = SourceFor(addresses, remote.Address);
  if (bytes.Length > 4096 || !Local(remote.Address) || source == null) return;
  var p = Json.Deserialize<Dictionary<string,object>>(Encoding.UTF8.GetString(bytes));
  if (!p.ContainsKey("lx") || Convert.ToInt32(p["lx"]) != 1 || Convert.ToString(p["datasetId"]) != dataset) return;
  string peerId = Convert.ToString(p["deviceId"]), epoch = Convert.ToString(p["epoch"]);
  int port = Convert.ToInt32(p["port"]);
  if (peerId == device || !Regex.IsMatch(peerId,"^[a-f0-9]{32}$") || !Regex.IsMatch(epoch,"^[a-f0-9]{32}$") || port < 1 || port > 65535) return;
  string name = Convert.ToString(p["name"]);
  emit("peer", new {lx=1, datasetId=dataset, deviceId=peerId, name=name.Substring(0,Math.Min(40,name.Length)), port, epoch, host=remote.Address.ToString()});
  object probe;
  if (allowReply && p.TryGetValue("probe", out probe) && probe is bool && (bool)probe) {
   byte[] reply = Encoding.UTF8.GetBytes(Json.Serialize(info));
   using (var sender = new UdpClient(new IPEndPoint(source.Ip, 0))) sender.Send(reply, reply.Length, remote);
  }
 }
 void Receive(UdpClient socket, string dataset, string device) {
  while (running && socket == udp) try {
   var remote = new IPEndPoint(IPAddress.Any, 0);
   var bytes = socket.Receive(ref remote);
   if (running && socket == udp) ReadDiscovery(bytes, remote, dataset, device, true);
  } catch (Exception) { }
 }
 internal static void DiscoverFrom(IPAddress source, IPEndPoint destination, byte[] packet, Action<byte[],IPEndPoint> receive) {
  using (var sender = new UdpClient(new IPEndPoint(source, 0))) {
   sender.EnableBroadcast = true;
   sender.Send(packet, packet.Length, destination);
   var elapsed = System.Diagnostics.Stopwatch.StartNew();
   while (elapsed.ElapsedMilliseconds < 240) {
    int remaining = (int)Math.Max(1, 240 - elapsed.ElapsedMilliseconds);
    if (!sender.Client.Poll(remaining * 1000, SelectMode.SelectRead)) break;
    var remote = new IPEndPoint(IPAddress.Any, 0);
    receive(sender.Receive(ref remote), remote);
   }
  }
 }
 void Beacon(TcpListener listener, string dataset, string device) {
  while (running && listener == server) {
   try {
    var announcement = new Dictionary<string,object>(RefreshNetwork(listener));
    announcement["probe"] = true;
    byte[] bytes = Encoding.UTF8.GetBytes(Json.Serialize(announcement));
    foreach (var address in addresses) {
     if (!running || listener != server) break;
     var broadcast = address.Broadcast();
     if (broadcast == null) continue;
     try {
      DiscoverFrom(address.Ip, new IPEndPoint(broadcast, Discovery), bytes, (reply, remote) => {
       if (running && listener == server) ReadDiscovery(reply, remote, dataset, device, false);
      });
     } catch (Exception) { }
    }
   } catch (Exception) { }
   Thread.Sleep(4000);
  }
 }
 internal Dictionary<string,object> Info{get{return info;}}
 internal void Stop(){lock(networkGate){running=false;if(server!=null)server.Stop();if(udp!=null)udp.Close();server=null;udp=null;}foreach(var p in replies.Values)p.TrySetResult("{\"error\":\"设备暂时离开，请稍后重试\",\"code\":\"PEER_PAUSED\"}");replies.Clear();lock(nonces)nonces.Clear();}
 public void Dispose(){Stop();}
}

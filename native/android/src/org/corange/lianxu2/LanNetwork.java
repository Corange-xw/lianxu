package org.corange.lianxu2;

import java.net.*;
import java.util.*;

/** Public Java network APIs only; does not enable tethering or inspect mobile data. */
final class LanNetwork {
 static final class Address {
  final String name; final InetAddress ip; final short prefix;
  Address(String name,InetAddress ip,short prefix){this.name=name;this.ip=ip;this.prefix=prefix;}
  Address(String name,String ip,int prefix)throws Exception{this(name,InetAddress.getByName(ip),(short)prefix);}
 }
 static boolean privateV4(InetAddress ip){return ip instanceof Inet4Address&&!ip.isLoopbackAddress()&&(ip.isSiteLocalAddress()||ip.isLinkLocalAddress());}
 static boolean excluded(String name){return name==null||name.toLowerCase(Locale.ROOT).matches("^(?:.*rmnet|ccmni|wwan|pdp|ccinet|clat|v4-|tun|tap|wg|ipsec|ppp|vpn).*" );}
 static boolean lanName(String name){return name!=null&&name.toLowerCase(Locale.ROOT).matches("^(?:wlan|wifi|swlan|softap|ap|p2p|br|bridge|eth|en|rndis|ncm|usb)[a-z0-9_.:-]*$");}
 static List<Address> select(List<Address> all,Set<String> preferred){
  List<Address> selected=new ArrayList<>();Set<String> seen=new HashSet<>();
  for(Address a:all)if(!excluded(a.name)&&privateV4(a.ip)&&(preferred.contains(a.name)||lanName(a.name))&&seen.add(a.name+"/"+a.ip.getHostAddress()))selected.add(a);
  return selected;
 }
 static List<Address> discover(Set<String> preferred)throws SocketException{
  List<Address> all=new ArrayList<>();Enumeration<NetworkInterface> list=NetworkInterface.getNetworkInterfaces();
  if(list!=null)while(list.hasMoreElements()){NetworkInterface n=list.nextElement();try{if(!n.isUp()||n.isLoopback())continue;for(InterfaceAddress a:n.getInterfaceAddresses())if(a!=null&&a.getAddress()!=null)all.add(new Address(n.getName(),a.getAddress(),a.getNetworkPrefixLength()));}catch(SocketException|NullPointerException ignored){}}
  return select(all,preferred);
 }
 static boolean contains(Address a,InetAddress peer){
  if(!(peer instanceof Inet4Address)||a.prefix<1||a.prefix>32)return false;
  byte[] local=a.ip.getAddress(),other=peer.getAddress();int bits=a.prefix;
  for(int i=0;i<4;i++){int n=Math.min(8,bits),mask=n==0?0:(255<<(8-n))&255;if(((local[i]&255)&mask)!=((other[i]&255)&mask))return false;bits-=n;}
  return true;
 }
 static Address sourceFor(List<Address> addresses,InetAddress peer){Address selected=null;for(Address a:addresses)if(contains(a,peer)&&(selected==null||a.prefix>selected.prefix))selected=a;return selected;}
 static String signature(List<Address> addresses) {
  List<String> keys = new ArrayList<>();
  for (Address address : addresses) keys.add(address.name + "/" + address.ip.getHostAddress() + "/" + address.prefix);
  Collections.sort(keys);
  return String.join("|", keys);
 }
 static InetAddress broadcast(Address a)throws UnknownHostException{
  if(a.prefix<1||a.prefix>30)return null;byte[] out=a.ip.getAddress().clone();int bits=a.prefix;
  for(int i=0;i<4;i++){int n=Math.min(8,bits),mask=n==0?0:(255<<(8-n))&255;out[i]=(byte)((out[i]&mask)|(~mask&255));bits-=n;}
  return InetAddress.getByAddress(out);
 }
}

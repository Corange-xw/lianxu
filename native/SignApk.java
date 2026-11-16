import com.android.apksig.ApkSigner;
import com.android.apksig.ApkVerifier;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.security.*;
import java.security.cert.X509Certificate;
import java.util.*;
public final class SignApk {
  public static void main(String[] args)throws Exception {
    char[] password=new String(Files.readAllBytes(Paths.get(args[1])),StandardCharsets.UTF_8).trim().toCharArray();
    KeyStore store=KeyStore.getInstance("PKCS12");try(InputStream input=new FileInputStream(args[0])){store.load(input,password);}
    String alias="lianxu2-local";PrivateKey key=(PrivateKey)store.getKey(alias,password);List<X509Certificate> certs=new ArrayList<>();for(java.security.cert.Certificate certificate:store.getCertificateChain(alias))certs.add((X509Certificate)certificate);
    ApkSigner.SignerConfig config=new ApkSigner.SignerConfig.Builder(alias,key,certs).build();
    new ApkSigner.Builder(Collections.singletonList(config)).setInputApk(new File(args[2])).setOutputApk(new File(args[3])).setMinSdkVersion(26).setV1SigningEnabled(true).setV2SigningEnabled(true).setV3SigningEnabled(true).build().sign();
    ApkVerifier.Result verification=new ApkVerifier.Builder(new File(args[3])).setMinCheckedPlatformVersion(26).build().verify();
    if(!verification.isVerified())throw new Exception("APK signature failed: "+verification.getErrors());
    System.out.println("APK signature verified; v2="+verification.isVerifiedUsingV2Scheme()+"; v3="+verification.isVerifiedUsingV3Scheme());Arrays.fill(password,'\0');
  }
}

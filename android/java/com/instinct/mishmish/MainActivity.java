package com.instinct.mishmish;

import android.Manifest;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.content.Intent;
import android.media.MediaRecorder;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.util.Base64;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.io.OutputStream;
import org.json.JSONObject;
import java.util.Locale;

public class MainActivity extends Activity {

    private static final int MIC_REQUEST = 7;
    private static final int SAVE_BACKUP_REQUEST = 11;
    private static final int LOAD_BACKUP_REQUEST = 12;
    private static final String ORIGIN_HOST = "mishmish.app";
    private static final String ORIGIN_HOST_URL = "https://mishmish.app/";

    private WebView web;
    private TextToSpeech tts;
    private boolean ttsReady = false;

    private SpeechRecognizer asr;
    private boolean asrBusy = false;

    private MediaRecorder recorder;
    private File recordFile;
    private long recordStartedAt = 0;
    private boolean startAfterPermission = false;
    private String pendingBackup = null;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        web.setBackgroundColor(0xFFFFFFFF);
        web.setOverScrollMode(WebView.OVER_SCROLL_NEVER);

        tts = new TextToSpeech(this, new TextToSpeech.OnInitListener() {
            @Override
            public void onInit(int status) {
                if (status == TextToSpeech.SUCCESS) {
                    int result = tts.setLanguage(Locale.US);
                    ttsReady = result != TextToSpeech.LANG_MISSING_DATA && result != TextToSpeech.LANG_NOT_SUPPORTED;
                }
            }
        });

        web.addJavascriptInterface(new TtsBridge(), "AndroidTTS");
        web.addJavascriptInterface(new VoiceBridge(), "AndroidVoice");
        web.addJavascriptInterface(new AsrBridge(), "AndroidASR");
        web.addJavascriptInterface(new BackupBridge(), "AndroidBackup");
        web.addJavascriptInterface(new ChromeBridge(), "AndroidChrome");
        web.addJavascriptInterface(new ReminderBridge(), "AndroidReminder");
        web.addJavascriptInterface(new SecureBridge(), "MishmishSecure");
        ensureChannel(this);
        // a reminder survives the app being closed; re-arm it whenever the app opens too
        if (reminderEnabled(this)) scheduleReminder(this);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri == null || !ORIGIN_HOST.equals(uri.getHost())) return null;
                String path = uri.getPath();
                if (path == null || path.equals("/") || path.isEmpty()) path = "/index.html";
                try {
                    InputStream stream = getAssets().open("www" + path);
                    String mime = "text/html";
                    if (path.endsWith(".js")) mime = "application/javascript";
                    else if (path.endsWith(".css")) mime = "text/css";
                    else if (path.endsWith(".woff2")) mime = "font/woff2";
                    else if (path.endsWith(".png")) mime = "image/png";
                    return new WebResourceResponse(mime, "utf-8", stream);
                } catch (IOException missing) {
                    return null;
                }
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, android.webkit.WebResourceError error) {
                if (request.isForMainFrame() && !view.getUrl().startsWith("file://")) {
                    view.loadUrl("file:///android_asset/www/index.html");
                }
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        boolean wantsAudio = false;
                        for (String resource : request.getResources()) {
                            if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource)) wantsAudio = true;
                        }
                        if (wantsAudio && hasMic()) {
                            request.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                        } else {
                            request.deny();
                        }
                    }
                });
            }
        });

        setContentView(web, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        if (!hasMic()) {
            requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, MIC_REQUEST);
        }

        web.loadUrl(ORIGIN_HOST_URL + "index.html");
    }

    private boolean hasMic() {
        return checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == MIC_REQUEST) {
            boolean granted = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
            if (granted && startAfterPermission) {
                startAfterPermission = false;
                startRecording();
            } else if (!granted) {
                emitState("denied");
            }
        }
    }

    /* ---------------- recording ---------------- */

    private void startRecording() {
        if (!hasMic()) {
            startAfterPermission = true;
            requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, MIC_REQUEST);
            return;
        }
        try {
            recordFile = new File(getCacheDir(), "mishmish-rec.m4a");
            if (recordFile.exists() && !recordFile.delete()) {
                // keep going, MediaRecorder overwrites the file
            }
            recorder = new MediaRecorder();
            recorder.setAudioSource(MediaRecorder.AudioSource.MIC);
            recorder.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4);
            recorder.setAudioEncoder(MediaRecorder.AudioEncoder.AAC);
            recorder.setAudioSamplingRate(44100);
            recorder.setAudioEncodingBitRate(96000);
            recorder.setOutputFile(recordFile.getAbsolutePath());
            recorder.prepare();
            recorder.start();
            recordStartedAt = System.currentTimeMillis();
            emitState("recording");
        } catch (Exception error) {
            releaseRecorder();
            emitState("error");
        }
    }

    private void stopRecording() {
        if (recorder == null) return;
        long durationMs = System.currentTimeMillis() - recordStartedAt;
        boolean stopped = true;
        try {
            recorder.stop();
        } catch (Exception error) {
            stopped = false;
        }
        releaseRecorder();
        if (!stopped) {
            emitState("error");
            return;
        }
        try {
            FileInputStream input = new FileInputStream(recordFile);
            ByteArrayOutputStream buffer = new ByteArrayOutputStream();
            byte[] chunk = new byte[8192];
            int read;
            while ((read = input.read(chunk)) > 0) {
                buffer.write(chunk, 0, read);
            }
            input.close();
            String base64 = Base64.encodeToString(buffer.toByteArray(), Base64.NO_WRAP);
            String js = "window.__voiceOnResult&&window.__voiceOnResult('" + base64 + "'," + durationMs + ")";
            web.evaluateJavascript(js, null);
        } catch (Exception error) {
            emitState("error");
        }
    }

    private void releaseRecorder() {
        if (recorder != null) {
            try {
                recorder.reset();
            } catch (Exception ignored) {
                // already released
            }
            try {
                recorder.release();
            } catch (Exception ignored) {
                // already released
            }
            recorder = null;
        }
    }

    private void emitState(final String state) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                web.evaluateJavascript("window.__voiceOnState&&window.__voiceOnState('" + state + "')", null);
            }
        });
    }

    /* ---------------- progress backup ----------------
       The app keeps everything in the WebView's local storage, so an uninstall
       takes it with it. Save writes the four keys to a file the learner picks;
       load reads that file back. Both go through the system document picker so
       the file leaves the app's private folder. */

    /**
     * Token storage backed by the Android keystore. The key is generated inside the
     * keystore and never leaves it; only the encrypted blob is written to prefs, so a
     * token lifted off the filesystem is useless without the device key.
     */
    private class SecureBridge {
        private static final String PREF = "mishmish_secure";
        private static final String ALIAS = "mishmish_tokens_v1";

        private javax.crypto.SecretKey key() throws Exception {
            java.security.KeyStore ks = java.security.KeyStore.getInstance("AndroidKeyStore");
            ks.load(null);
            if (ks.containsAlias(ALIAS)) {
                return ((java.security.KeyStore.SecretKeyEntry) ks.getEntry(ALIAS, null)).getSecretKey();
            }
            javax.crypto.KeyGenerator gen = javax.crypto.KeyGenerator.getInstance("AES", "AndroidKeyStore");
            gen.init(new android.security.keystore.KeyGenParameterSpec.Builder(ALIAS, android.security.keystore.KeyProperties.PURPOSE_ENCRYPT | android.security.keystore.KeyProperties.PURPOSE_DECRYPT)
                    .setBlockModes(android.security.keystore.KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(android.security.keystore.KeyProperties.ENCRYPTION_PADDING_NONE)
                    .setKeySize(256)
                    .build());
            return gen.generateKey();
        }

        @JavascriptInterface
        public String get(String name) {
            try {
                SharedPreferences prefs = getSharedPreferences(PREF, MODE_PRIVATE);
                String stored = prefs.getString(name, null);
                if (stored == null) return null;
                byte[] all = Base64.decode(stored, Base64.NO_WRAP);
                byte[] iv = new byte[12];
                byte[] body = new byte[all.length - 12];
                System.arraycopy(all, 0, iv, 0, 12);
                System.arraycopy(all, 12, body, 0, body.length);
                javax.crypto.Cipher cipher = javax.crypto.Cipher.getInstance("AES/GCM/NoPadding");
                cipher.init(javax.crypto.Cipher.DECRYPT_MODE, key(), new javax.crypto.spec.GCMParameterSpec(128, iv));
                return new String(cipher.doFinal(body), "UTF-8");
            } catch (Exception e) {
                return null;
            }
        }

        @JavascriptInterface
        public boolean set(String name, String value) {
            try {
                javax.crypto.Cipher cipher = javax.crypto.Cipher.getInstance("AES/GCM/NoPadding");
                cipher.init(javax.crypto.Cipher.ENCRYPT_MODE, key());
                byte[] body = cipher.doFinal(value.getBytes("UTF-8"));
                byte[] iv = cipher.getIV();
                byte[] all = new byte[iv.length + body.length];
                System.arraycopy(iv, 0, all, 0, iv.length);
                System.arraycopy(body, 0, all, iv.length, body.length);
                getSharedPreferences(PREF, MODE_PRIVATE).edit().putString(name, Base64.encodeToString(all, Base64.NO_WRAP)).apply();
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public boolean remove(String name) {
            getSharedPreferences(PREF, MODE_PRIVATE).edit().remove(name).apply();
            return true;
        }
    }

    private class BackupBridge {
        @JavascriptInterface
        public boolean available() {
            return true;
        }

        @JavascriptInterface
        public void save(final String json) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        pendingBackup = json;
                        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                        intent.addCategory(Intent.CATEGORY_OPENABLE);
                        intent.setType("application/json");
                        intent.putExtra(Intent.EXTRA_TITLE, "mishmish-progress.json");
                        startActivityForResult(intent, SAVE_BACKUP_REQUEST);
                    } catch (Exception e) {
                        backupResult(false, null, "dialog");
                    }
                }
            });
        }

        @JavascriptInterface
        public void load() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                        intent.addCategory(Intent.CATEGORY_OPENABLE);
                        intent.setType("*/*");
                        startActivityForResult(intent, LOAD_BACKUP_REQUEST);
                    } catch (Exception e) {
                        backupResult(false, null, "dialog");
                    }
                }
            });
        }
    }

    private void backupResult(boolean ok, String data, String reason) {
        try {
            JSONObject out = new JSONObject();
            out.put("ok", ok);
            if (data != null) out.put("data", data);
            if (reason != null) out.put("reason", reason);
            final String js = "if(window.__backupResult){window.__backupResult(JSON.parse("
                    + JSONObject.quote(out.toString()) + "));}";
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    web.evaluateJavascript(js, null);
                }
            });
        } catch (Exception ignored) {
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != SAVE_BACKUP_REQUEST && requestCode != LOAD_BACKUP_REQUEST) return;
        if (resultCode != RESULT_OK || data == null || data.getData() == null) {
            backupResult(false, null, "cancelled");
            return;
        }
        Uri uri = data.getData();
        if (requestCode == SAVE_BACKUP_REQUEST) {
            try {
                OutputStream out = getContentResolver().openOutputStream(uri);
                out.write(pendingBackup.getBytes("UTF-8"));
                out.flush();
                out.close();
                backupResult(true, null, null);
            } catch (Exception e) {
                backupResult(false, null, "write");
            }
        } else {
            try {
                InputStream in = getContentResolver().openInputStream(uri);
                ByteArrayOutputStream buffer = new ByteArrayOutputStream();
                byte[] chunk = new byte[8192];
                int read;
                int total = 0;
                while ((read = in.read(chunk)) > 0 && total < 4 * 1024 * 1024) {
                    buffer.write(chunk, 0, read);
                    total += read;
                }
                in.close();
                backupResult(true, buffer.toString("UTF-8"), null);
            } catch (Exception e) {
                backupResult(false, null, "read");
            }
        }
    }

    /* ---------------- bridges ---------------- */

    private class VoiceBridge {
        @JavascriptInterface
        public void start() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    startRecording();
                }
            });
        }

        @JavascriptInterface
        public void stop() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    stopRecording();
                }
            });
        }
    }


    /* ---------------- speech recognition (pronunciation check) ----------------
       The recognizer hears the line and gives back words. It is not a phoneme
       scorer: the app compares the words it heard with the words it asked for and
       says which word was not clear. When the phone has no English pack the app
       says so instead of inventing a verdict. */

    private class AsrBridge {
        @JavascriptInterface
        public boolean canListen() {
            try {
                return SpeechRecognizer.isRecognitionAvailable(MainActivity.this);
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public void listen() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    startListening();
                }
            });
        }

        @JavascriptInterface
        public void cancel() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    stopListening();
                }
            });
        }
    }

    private void emitAsr(final String js) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                web.evaluateJavascript(js, null);
            }
        });
    }

    private static String jsString(String text) {
        if (text == null) return "''";
        StringBuilder b = new StringBuilder("'");
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if (c == '\\' || c == '\'') b.append('\\').append(c);
            else if (c == '\n') b.append("\\n");
            else if (c == '\r') b.append("\\r");
            else b.append(c);
        }
        return b.append("'").toString();
    }

    private void startListening() {
        if (asrBusy) return;
        if (!hasMic()) {
            emitAsr("window.__asrOnError&&window.__asrOnError('denied')");
            return;
        }
        if (recorder != null) stopRecording();
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            emitAsr("window.__asrOnError&&window.__asrOnError('unavailable')");
            return;
        }
        if (asr == null) {
            asr = SpeechRecognizer.createSpeechRecognizer(this);
            asr.setRecognitionListener(new android.speech.RecognitionListener() {
                @Override
                public void onReadyForSpeech(Bundle params) {}

                @Override
                public void onBeginningOfSpeech() {}

                @Override
                public void onRmsChanged(float rmsdB) {}

                @Override
                public void onBufferReceived(byte[] buffer) {}

                @Override
                public void onEndOfSpeech() {}

                @Override
                public void onError(int error) {
                    asrBusy = false;
                    emitAsr("window.__asrOnError&&window.__asrOnError(" + jsString(asrErrorName(error)) + ")");
                }

                @Override
                public void onResults(Bundle results) {
                    asrBusy = false;
                    ArrayList<String> list = results == null ? null
                            : results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    String best = (list != null && !list.isEmpty()) ? list.get(0) : "";
                    emitAsr("window.__asrOnText&&window.__asrOnText(" + jsString(best) + ")");
                }

                @Override
                public void onPartialResults(Bundle partialResults) {}

                @Override
                public void onEvent(int eventType, Bundle params) {}
            });
        }
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-US");
        intent.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true);
        intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        intent.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getPackageName());
        asrBusy = true;
        try {
            asr.startListening(intent);
        } catch (Exception e) {
            asrBusy = false;
            emitAsr("window.__asrOnError&&window.__asrOnError('unavailable')");
        }
    }

    private void stopListening() {
        asrBusy = false;
        if (asr != null) {
            try {
                asr.cancel();
            } catch (Exception ignored) {
                // already stopped
            }
        }
    }

    private String asrErrorName(int code) {
        switch (code) {
            case SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE:
            case SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED:
                return "language_unavailable";
            case SpeechRecognizer.ERROR_NETWORK:
            case SpeechRecognizer.ERROR_NETWORK_TIMEOUT:
            case SpeechRecognizer.ERROR_SERVER:
                return "network";
            case SpeechRecognizer.ERROR_NO_MATCH:
                return "no_match";
            case SpeechRecognizer.ERROR_SPEECH_TIMEOUT:
                return "no_speech";
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS:
                return "denied";
            case SpeechRecognizer.ERROR_RECOGNIZER_BUSY:
                return "busy";
            default:
                return "unknown";
        }
    }

    private class TtsBridge {
        @JavascriptInterface
        public boolean ready() {
            return ttsReady;
        }

        @JavascriptInterface
        public boolean speak(final String text, final String rate) {
            final boolean canSpeak = ttsReady;
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (!ttsReady) return;
                    float speed = 1f;
                    try {
                        speed = Float.parseFloat(rate);
                    } catch (Exception ignored) {
                        // default speed
                    }
                    tts.setSpeechRate(speed);
                    tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "mishmish");
                }
            });
            return canSpeak;
        }

        @JavascriptInterface
        public void stop() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (ttsReady) tts.stop();
                }
            });
        }
    }

    /* ---------------- lifecycle ---------------- */

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("(window.__lsBack?window.__lsBack():'false')", value -> {
            if (value == null || value.contains("false")) {
                finish();
            }
        });
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (ttsReady) tts.stop();
        web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        // the clock or the timezone may have moved while the app was away
        if (reminderEnabled(this)) scheduleReminder(this);
    }

    @Override
    protected void onDestroy() {
        stopListening();
        if (asr != null) {
            try {
                asr.destroy();
            } catch (Exception ignored) {
                // gone already
            }
            asr = null;
        }
        releaseRecorder();
        if (tts != null) {
            tts.stop();
            tts.shutdown();
        }
        if (web != null) {
            web.destroy();
        }
        super.onDestroy();
    }

    /** The status and navigation bars are drawn by the system, not by the page, so the
     *  page tells the shell which surface it is on. Called on every theme change. */
    private class ChromeBridge {
        @JavascriptInterface
        public String version() {
            try {
                return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
            } catch (Exception e) {
                return "";
            }
        }

        @JavascriptInterface
        public void setSurface(final boolean dark) {
            runOnUiThread(new Runnable() {
                public void run() {
                    int surface = dark ? 0xFF14110E : 0xFFF7F3EA;
                    getWindow().setStatusBarColor(surface);
                    getWindow().setNavigationBarColor(surface);
                    if (web != null) web.setBackgroundColor(surface);
                    if (android.os.Build.VERSION.SDK_INT >= 23) {
                        android.view.View decor = getWindow().getDecorView();
                        int flags = decor.getSystemUiVisibility();
                        if (dark) flags &= ~android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                        else flags |= android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                        if (android.os.Build.VERSION.SDK_INT >= 26) {
                            if (dark) flags &= ~android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                            else flags |= android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                        }
                        decor.setSystemUiVisibility(flags);
                    }
                }
            });
        }
    }


    // ---- the daily reminder: a real alarm, so it fires with the app closed ----

    private static final String PREF = "mishmish_reminder";
    private static final String CHANNEL = "mishmish_daily";
    private static final int REMINDER_ID = 41;
    private static final int ALARM_ID = 42;

    private static SharedPreferences prefs(Context ctx) {
        return ctx.getSharedPreferences(PREF, Context.MODE_PRIVATE);
    }

    static boolean reminderEnabled(Context ctx) {
        return prefs(ctx).getBoolean("enabled", false);
    }

    private static void ensureChannel(Context ctx) {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            NotificationChannel ch = new NotificationChannel(CHANNEL, "تذكير لسان", NotificationManager.IMPORTANCE_DEFAULT);
            ch.setDescription("تذكير الجلسة اليومية");
            nm.createNotificationChannel(ch);
        }
    }

    /** The next time today at hour:minute, or tomorrow if that moment has passed. */
    private static long nextAt(int hour, int minute) {
        java.util.Calendar c = java.util.Calendar.getInstance();
        c.set(java.util.Calendar.HOUR_OF_DAY, hour);
        c.set(java.util.Calendar.MINUTE, minute);
        c.set(java.util.Calendar.SECOND, 0);
        c.set(java.util.Calendar.MILLISECOND, 0);
        if (c.getTimeInMillis() <= System.currentTimeMillis()) {
            c.add(java.util.Calendar.DAY_OF_YEAR, 1);
        }
        return c.getTimeInMillis();
    }

    private static PendingIntent alarmIntent(Context ctx) {
        Intent i = new Intent(ctx, ReminderReceiver.class);
        i.setAction("com.instinct.mishmish.REMIND");
        return PendingIntent.getBroadcast(ctx, ALARM_ID, i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void scheduleReminder(Context ctx) {
        if (!reminderEnabled(ctx)) return;
        SharedPreferences p = prefs(ctx);
        int hour = p.getInt("hour", 19);
        int minute = p.getInt("minute", 0);
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        long at = nextAt(hour, minute);
        boolean exact = true;
        if (Build.VERSION.SDK_INT >= 31) exact = am.canScheduleExactAlarms();
        if (exact) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, alarmIntent(ctx));
        else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, alarmIntent(ctx));
    }

    static void cancelReminder(Context ctx) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am != null) am.cancel(alarmIntent(ctx));
    }

    static void postReminder(Context ctx) {
        SharedPreferences p = prefs(ctx);
        String title = p.getString("title", "جلسة النهاردة");
        String body = p.getString("body", "دقيقتين إنجليزي وخلاص. افتح لسان وابدأ الجلسة.");
        ensureChannel(ctx);
        Intent open = new Intent(ctx, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent tap = PendingIntent.getActivity(ctx, REMINDER_ID, open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b = (Build.VERSION.SDK_INT >= 26)
                ? new Notification.Builder(ctx, CHANNEL)
                : new Notification.Builder(ctx);
        // A notification icon must be a white silhouette: the launcher bitmap drew as a
        // coloured blob in the shade. The monochrome layer is exactly that silhouette.
        int small = ctx.getResources().getIdentifier("ic_launcher_monochrome", "mipmap", ctx.getPackageName());
        b.setSmallIcon(small != 0 ? small : ctx.getApplicationInfo().icon)
                .setContentTitle(title)
                .setContentText(body)
                .setAutoCancel(true)
                .setContentIntent(tap);
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.notify(REMINDER_ID, b.build());
    }

    /** Fires at the chosen time, with the app closed, then arms tomorrow. */
    public static class ReminderReceiver extends BroadcastReceiver {
        @Override
        public void onReceive(Context ctx, Intent intent) {
            postReminder(ctx);
            scheduleReminder(ctx);
        }
    }

    /** A phone restart drops alarms, so the reminder is re-armed on boot and on update. */
    public static class BootReceiver extends BroadcastReceiver {
        @Override
        public void onReceive(Context ctx, Intent intent) {
            if (reminderEnabled(ctx)) scheduleReminder(ctx);
        }
    }

    private class ReminderBridge {
        @JavascriptInterface
        public void setDaily(final int hour, final int minute, final String title, final String body) {
            runOnUiThread(new Runnable() {
                public void run() {
                    SharedPreferences.Editor e = prefs(MainActivity.this).edit();
                    e.putBoolean("enabled", true);
                    e.putInt("hour", hour);
                    e.putInt("minute", minute);
                    e.putString("title", title);
                    e.putString("body", body);
                    e.apply();
                    if (Build.VERSION.SDK_INT >= 33
                            && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
                        requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 21);
                    }
                    scheduleReminder(MainActivity.this);
                }
            });
        }

        @JavascriptInterface
        public void clear() {
            runOnUiThread(new Runnable() {
                public void run() {
                    prefs(MainActivity.this).edit().putBoolean("enabled", false).apply();
                    cancelReminder(MainActivity.this);
                    NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
                    if (nm != null) nm.cancel(REMINDER_ID);
                }
            });
        }

        /** What is actually armed, so the page can show the truth rather than its own guess. */
        @JavascriptInterface
        public String status() {
            SharedPreferences p = prefs(MainActivity.this);
            boolean on = p.getBoolean("enabled", false);
            boolean exact = true;
            if (Build.VERSION.SDK_INT >= 31) {
                AlarmManager am = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
                exact = am != null && am.canScheduleExactAlarms();
            }
            boolean notifications = true;
            if (Build.VERSION.SDK_INT >= 33) {
                notifications = checkSelfPermission("android.permission.POST_NOTIFICATIONS") == PackageManager.PERMISSION_GRANTED;
            }
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null && Build.VERSION.SDK_INT >= 24) notifications = notifications && nm.areNotificationsEnabled();
            return "{\"enabled\":" + on + ",\"hour\":" + p.getInt("hour", 19)
                    + ",\"minute\":" + p.getInt("minute", 0) + ",\"exact\":" + exact
                    + ",\"notifications\":" + notifications + "}";
        }
    }

}

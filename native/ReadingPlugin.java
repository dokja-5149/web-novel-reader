package io.github.dokja5149.novelume;

import android.view.*;
import androidx.core.view.*;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "Reading")
public class ReadingPlugin extends Plugin {
    volatile boolean volumeKeys;
    @PluginMethod public void controls(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            Window window = getActivity().getWindow();
            WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(window, window.getDecorView());
            bars.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            if (call.getBoolean("immersive", false)) bars.hide(WindowInsetsCompat.Type.systemBars());
            else bars.show(WindowInsetsCompat.Type.systemBars());
            if (call.getBoolean("awake", false)) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            volumeKeys = call.getBoolean("volumeKeys", false);
            call.resolve();
        });
    }
    @PluginMethod public void feedback(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            getBridge().getWebView().performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);
            call.resolve();
        });
    }
    private android.speech.tts.TextToSpeech speech;
    private volatile boolean ready;
    @Override public void load() {
        speech = new android.speech.tts.TextToSpeech(getContext(), status -> ready = status == 0);
        speech.setOnUtteranceProgressListener(new android.speech.tts.UtteranceProgressListener() {
            public void onStart(String id) {}
            public void onDone(String id) { finished(id, false); }
            public void onError(String id) { finished(id, true); }
        });
    }
    private void finished(String id, boolean error) {
        JSObject data = new JSObject();
        data.put("id", id);
        data.put("error", error);
        notifyListeners("finished", data);
    }
    @PluginMethod public void voices(PluginCall call) {
        JSArray list = new JSArray();
        if (ready && speech.getVoices() != null)
            for (android.speech.tts.Voice voice : speech.getVoices())
                if (!voice.isNetworkConnectionRequired()) list.put(voice.getName());
        JSObject result = new JSObject();
        result.put("names", list);
        call.resolve(result);
    }
    @PluginMethod public void read(PluginCall call) {
        if (!ready || speech.getVoices() == null) { call.reject("Install an offline voice in Android settings."); return; }
        for (android.speech.tts.Voice voice : speech.getVoices())
            if (!voice.isNetworkConnectionRequired() && voice.getName().equals(call.getString("voice"))) {
                speech.setVoice(voice);
                speech.setSpeechRate(call.getDouble("rate", 1.0).floatValue());
                if (speech.speak(call.getString("text"), 0, null, call.getString("id")) == 0) call.resolve();
                else call.reject("Voice unavailable");
                return;
            }
        call.reject("Select an installed offline voice.");
    }
    @PluginMethod public void silence(PluginCall call) { speech.stop(); call.resolve(); }
    @Override protected void handleOnDestroy() {
        if (speech != null) { speech.stop(); speech.shutdown(); }
        super.handleOnDestroy();
    }
}

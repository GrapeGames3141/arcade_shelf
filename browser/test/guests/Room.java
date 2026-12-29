package test.guest;

import android.Manifest;
import android.app.Activity;
import android.app.PictureInPictureParams;
import android.content.Intent;
import android.graphics.Color;
import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioTrack;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.provider.Settings;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/** A small app for the tests of Kidigator: a "movie player" and a "game". Its buttons try to lead somewhere else, as real apps do. */
public class Room extends Activity {
    /** Like many apps, it opens with a picture and only then with what it is for. */
    public static final class Door extends Activity {
        @Override protected void onCreate(Bundle b) {
            super.onCreate(b);
            new Handler(getMainLooper()).postDelayed(() -> { startActivity(new Intent(this, Room.class)); finish(); }, 600);
        }
    }

    /** One more page of the same app. */
    public static final class Side extends Room { }

    private static MediaSession session;
    private static AudioTrack music;
    private LinearLayout all;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        all = new LinearLayout(this);
        all.setOrientation(LinearLayout.VERTICAL);
        ScrollView view = new ScrollView(this);
        view.setFitsSystemWindows(true);
        view.setBackgroundColor(Color.WHITE);
        view.addView(all);
        setContentView(view);
        TextView name = new TextView(this);
        name.setText(getApplicationInfo().loadLabel(getPackageManager()) + (getClass() == Side.class ? ", next page" : ", first page"));
        name.setTextSize(24);
        name.setTextColor(Color.BLACK);
        name.setPadding(40, 40, 40, 40);
        all.addView(name);
        String other = getPackageName().endsWith("film") ? "test.guest.game" : "test.guest.film";
        add("Settings", () -> startActivity(new Intent(Settings.ACTION_SETTINGS)));
        add("Settings apart", () -> startActivity(new Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)));
        add("Settings beside", () -> startActivity(new Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_LAUNCH_ADJACENT)));
        add("Website", () -> startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://example.com/"))));
        add("Other app", () -> startActivity(getPackageManager().getLaunchIntentForPackage(other)));
        add("Next page", () -> startActivity(new Intent(this, Side.class)));
        add("Camera", () -> requestPermissions(new String[] {Manifest.permission.CAMERA}, 1));
        add("Small picture", () -> { if (android.os.Build.VERSION.SDK_INT >= 26) enterPictureInPictureMode(new PictureInPictureParams.Builder().build()); });
        add("Music", this::play);
        add("Fall over", () -> { throw new IllegalStateException("on purpose"); });
    }

    private void add(String text, Runnable go) {
        Button b = new Button(this);
        b.setText(text);
        b.setAllCaps(false);
        b.setOnClickListener(v -> go.run());
        all.addView(b);
    }

    /** A tone without end. It stops when a headset, or another app, sends "pause". */
    private void play() {
        if (session == null) {
            int rate = 22050;
            short[] wave = new short[rate];
            for (int i = 0; i < rate; i++) wave[i] = (short) (4000 * Math.sin(2 * Math.PI * 440 * i / rate));
            music = new AudioTrack(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build(),
                new AudioFormat.Builder().setSampleRate(rate).setEncoding(AudioFormat.ENCODING_PCM_16BIT).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build(), rate * 2, AudioTrack.MODE_STATIC, 0);
            music.write(wave, 0, rate);
            music.setLoopPoints(0, rate, -1);
            session = new MediaSession(getApplicationContext(), "music");
            session.setCallback(new MediaSession.Callback() { @Override public void onPause() { music.pause(); say(PlaybackState.STATE_PAUSED); } });
            session.setActive(true);
        }
        music.play();
        say(PlaybackState.STATE_PLAYING);
    }

    private static void say(int state) { session.setPlaybackState(new PlaybackState.Builder().setActions(PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE).setState(state, 0, 1).build()); }
}

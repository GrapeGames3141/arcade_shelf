package com.thearcadeshelf.app;

import android.annotation.SuppressLint;
import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.os.Build;
import android.text.SpannableString;
import android.text.TextUtils;
import android.text.style.ForegroundColorSpan;
import android.util.TypedValue;
import android.view.FocusFinder;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.util.Collections;

/**
 * The way out for parents, over whatever is on the screen: a number pad that takes the PIN or the recovery code. It is made of
 * Android's own parts and asks no page for anything, so it also works while a game hangs or the web engine is broken
 * (Main.way, and "Ways out" in browser/README.md). It scrolls, because with a huge font on a tiny screen "OK" must still be there.
 */
@SuppressLint("ViewConstructor") final class Exit extends ScrollView {
    interface Door {
        /** -1: right. 0: wrong. Else the minutes to wait (Guard.check). */
        int check(String code);
        void open(Exit e);
        void close();
    }

    private static final int WRAP = LinearLayout.LayoutParams.WRAP_CONTENT, INK = 0xFFF3F1E4, SOFT = 0xFFCDD5CA, BAD = 0xFFFF9D85, DARK = 0xFF172019, KEY = 0xFF29312A;
    private final Door door;
    private final LinearLayout box, words, keys;
    private final TextView why, dots, bad;
    private String code = "";
    private boolean asking = true;                    // still for a code, not yet for what to do

    Exit(Context c, int whyText, Door door) {
        super(c);
        this.door = door;
        setBackgroundColor(c.getColor(R.color.back));
        setClickable(true);                           // nothing behind it gets a finger
        setFocusableInTouchMode(true);
        if (Build.VERSION.SDK_INT >= 26) setDefaultFocusHighlightEnabled(false);        // a white veil over all of it, as over the pages (Main.view)
        setFillViewport(true);
        box = new LinearLayout(c);
        box.setGravity(Gravity.CENTER);
        box.setPadding(dp(16), dp(10), dp(16), dp(10));
        addView(box, new LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT));
        words = column();
        keys = column();
        line(24, INK, true).setText(R.string.for_parents);
        why = line(16, SOFT, false);
        why.setText(whyText);
        dots = line(20, c.getColor(R.color.lime), false);
        bad = line(15, BAD, false);
        for (String row : new String[] { "123", "456", "789", "⌫0✓" }) {
            LinearLayout r = new LinearLayout(c);
            r.setBaselineAligned(false);              // "OK" is smaller than the digits, and its key would hang lower
            for (char k : row.toCharArray()) {
                Button b = button(k == '✓' ? c.getString(android.R.string.ok) : String.valueOf(k), k == '✓', () -> press(k));
                if (k == '⌫') b.setContentDescription(c.getString(R.string.delete));
                // As big as the font of the device wants it, but no key cuts it off.
                b.setTextSize(TypedValue.COMPLEX_UNIT_PX, Math.min(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, k == '✓' ? 18 : 24, getResources().getDisplayMetrics()), dp(32)));
                b.setIncludeFontPadding(false);
                b.setPadding(0, 0, 0, 0);
                r.addView(b, room(84, 54, 5, 5));
            }
            keys.addView(r, new LinearLayout.LayoutParams(WRAP, WRAP));
        }
        also(R.string.back_to_kids, door::close);
        paint();
    }

    /** One more button under the keys. */
    void also(int text, Runnable go) { more(getContext().getString(text), false, go); }

    void say(CharSequence text) { bad.setText(text); }

    /** It is a parent. What shall happen? Texts and what they do, in turns; the first one is the big one. */
    void ask(CharSequence text, Object... choices) {
        asking = false;
        why.setText(text);
        dots.setVisibility(GONE);
        bad.setVisibility(GONE);
        keys.removeAllViews();
        for (int i = 0; i < choices.length; i += 2) more((CharSequence) choices[i], i == 0, (Runnable) choices[i + 1]);
        requestFocus();
    }

    /** A keyboard or a remote control can type too. */
    boolean typed(KeyEvent e) {
        int k = e.getKeyCode(), digit = k >= KeyEvent.KEYCODE_0 && k <= KeyEvent.KEYCODE_9 ? k - KeyEvent.KEYCODE_0 : k >= KeyEvent.KEYCODE_NUMPAD_0 && k <= KeyEvent.KEYCODE_NUMPAD_9 ? k - KeyEvent.KEYCODE_NUMPAD_0 : -1;
        char key = digit >= 0 ? (char) ('0' + digit) : k == KeyEvent.KEYCODE_DEL ? '⌫' : (k == KeyEvent.KEYCODE_ENTER || k == KeyEvent.KEYCODE_NUMPAD_ENTER) && !code.isEmpty() ? '✓' : 0;
        if (!asking || key == 0) return false;
        if (e.getAction() == KeyEvent.ACTION_DOWN && e.getRepeatCount() == 0) press(key);
        return true;
    }

    private void press(char key) {
        if (!asking) return;
        bad.setText("");
        if (key == '⌫') code = code.isEmpty() ? "" : code.substring(0, code.length() - 1);
        else if (key != '✓') { if (code.length() < 12) code += key; }
        else if (code.length() < 4) bad.setText(R.string.four_digits);
        else {
            int wait = door.check(code);
            code = "";
            if (wait < 0) { door.open(this); return; }
            bad.setText(wait == 0 ? getContext().getString(R.string.not_right) : getResources().getQuantityString(R.plurals.too_many, wait, wait));
        }
        paint();
    }

    private void paint() {
        int n = code.length();
        SpannableString s = new SpannableString(TextUtils.join(" ", Collections.nCopies(Math.max(4, n), "●")));
        if (n < 4) s.setSpan(new ForegroundColorSpan(0x40FFFFFF), n * 2, s.length(), 0);
        dots.setText(s);
        dots.setContentDescription(String.valueOf(n));
    }

    /** Beside each other where the screen is low, like on a phone that lies on its side. */
    @Override protected void onMeasure(int w, int h) {
        boolean low = MeasureSpec.getSize(h) < dp(520);
        box.setOrientation(low && MeasureSpec.getSize(w) >= dp(600) ? LinearLayout.HORIZONTAL : LinearLayout.VERTICAL);
        for (int i = 0; asking && i < 4; i++) for (int j = 0; j < 3; j++) ((LinearLayout) keys.getChildAt(i)).getChildAt(j).getLayoutParams().height = dp(low ? 44 : 54);
        super.onMeasure(w, h);
    }

    /** The arrow keys of a keyboard stay in here. */
    @Override public View focusSearch(View from, int way) { return FocusFinder.getInstance().findNextFocus(this, from, way); }

    private LinearLayout column() {
        LinearLayout c = new LinearLayout(getContext());
        c.setOrientation(LinearLayout.VERTICAL);
        c.setGravity(Gravity.CENTER);
        box.addView(c, new LinearLayout.LayoutParams(WRAP, WRAP));
        return c;
    }

    private TextView line(int size, int colour, boolean bold) {
        TextView t = new TextView(getContext());
        t.setTextSize(size);
        t.setTextColor(colour);
        t.setGravity(Gravity.CENTER);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        words.addView(t, room(286, 0, 0, 3));
        return t;
    }

    private void more(CharSequence text, boolean main, Runnable go) {
        Button b = button(text, main, go);
        b.setTextSize(16);
        b.setMinHeight(dp(48));                       // higher with a huge font
        keys.addView(b, room(272, 0, 0, 4));
    }

    private Button button(CharSequence text, boolean main, Runnable go) {
        Button b = new Button(getContext());
        b.setText(text);
        b.setAllCaps(false);
        b.setMinWidth(0);
        b.setMinHeight(0);
        b.setPadding(dp(8), dp(4), dp(8), dp(4));
        b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setTextColor(main ? DARK : INK);
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(main ? getContext().getColor(R.color.lime) : KEY);
        shape.setCornerRadius(dp(18));
        b.setBackground(new RippleDrawable(ColorStateList.valueOf(0x55FFFFFF), shape, null));
        b.setStateListAnimator(null);
        b.setOnClickListener(v -> go.run());
        return b;
    }

    private LinearLayout.LayoutParams room(int wide, int high, int side, int above) {
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(dp(wide), high == 0 ? WRAP : dp(high));
        p.setMargins(dp(side), dp(above), dp(side), dp(above));
        return p;
    }

    private int dp(int n) { return Math.round(n * getResources().getDisplayMetrics().density); }
}

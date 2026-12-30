"""Spectrograms of sounds written by sound.py: python3 test/spec.py eng_stock hen mus_race"""
import numpy as np, wave, sys, os
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'out'); R=O+'/snd/'; ks=sys.argv[1:]; fig,ax=plt.subplots((len(ks)+2)//3,3,figsize=(18,3.1*((len(ks)+2)//3)))
for a,k in zip(ax.flat,ks):
    w=wave.open(R+k+'.wav'); d=np.frombuffer(w.readframes(w.getnframes()),np.int16)/32768; d=d[:22050*8]; a.specgram(d+1e-6,NFFT=1024 if len(d)>22050 else 512,noverlap=700 if len(d)>22050 else 400,Fs=22050,vmin=-110,vmax=-30); a.set_title(k,fontsize=9); a.set_ylim(0,6000)
plt.tight_layout(); plt.savefig(O+'/spec.png',dpi=70)
# tuning check of plucked notes in the race tune: strongest partials
w=wave.open(R+'mus_race.wav'); d=np.frombuffer(w.readframes(w.getnframes()),np.int16)/32768; X=np.abs(np.fft.rfft(d*np.hanning(len(d)))); f=np.fft.rfftfreq(len(d),1/22050); 
import math
out=[]
for lo,hi in [(90,2000)]:
    m=(f>lo)&(f<hi); Y=X.copy(); Y[~m]=0
    for _ in range(14):
        i=int(np.argmax(Y)); n=69+12*math.log2(f[i]/440); out.append((round(f[i],1),round(n,2))); Y[max(0,i-60):i+60]=0
print(out)

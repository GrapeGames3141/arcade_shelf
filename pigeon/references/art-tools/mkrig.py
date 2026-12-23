"""Cuts the painted pigeon and falcon into parts that can move. All coordinates are in the 1536x1024 'wing up' painting."""
import cv2,numpy as np,pickle
from paths import S
rd=lambda n:cv2.imread(S+n+'.png',-1).astype(np.float32)
H,W=1024,1536
def poly(pts,f=0,shape=(H,W)):
    m=np.zeros(shape,np.uint8); cv2.fillPoly(m,[np.array(pts,np.int32)],255,cv2.LINE_AA); m=m.astype(np.float32)/255
    return cv2.GaussianBlur(m,(0,0),f) if f else m
def shift(im,dx,dy): return cv2.warpAffine(im,np.float32([[1,0,dx],[0,1,dy]]),(W,H))
def bleed(im,n=14):
    """push edge colours outward under the transparent pixels, so filtering never pulls in a dark or green fringe"""
    a=im[...,3]; c=im[...,:3].copy(); k=(a>200).astype(np.float32); acc=c*k[...,None]; w=k.copy()
    for s in (1.5,3,6,12,24):
        b=cv2.GaussianBlur(acc,(0,0),s); bw=cv2.GaussianBlur(w,(0,0),s); f=(b/np.maximum(bw,1e-4)[...,None]); need=(k<.5)&(bw>1e-3); c[need]=f[need]; k[need]=1
    # half transparent edge pixels keep some of their own colour
    e=(a>90)[...,None]; out=im.copy(); out[...,:3]=np.where(e,im[...,:3],c); return out
def cut(im,m): o=im.copy(); o[...,3]*=m; return o
def over(a,b):
    aa=b[...,3:]/255; ab=a[...,3:]/255; o=aa+ab*(1-aa); c=(b[...,:3]*aa+a[...,:3]*ab*(1-aa))/np.maximum(o,1e-4); return np.dstack([c,o*255])
def halfplane(p,q,f):
    """1 on the right hand side of p->q, soft over f pixels"""
    yy,xx=np.mgrid[0:H,0:W].astype(np.float32); dx,dy=q[0]-p[0],q[1]-p[1]; L=np.hypot(dx,dy); d=((xx-p[0])*-dy+(yy-p[1])*dx)/L; t=np.clip(d/f*.5+.5,0,1); return t*t*(3-2*t)
shiftm=lambda m,dy:cv2.warpAffine(m,np.float32([[1,0,0],[0,1,dy]]),(W,H))
R={}
# ---------------- pigeon ----------------
U=rd('pigeon'); D=shift(rd('pigeon_down'),0,256)
root=[(560,700),(600,699),(660,703),(720,697),(780,676),(830,655),(868,632),(906,612)]
nearU=poly([(300,0),(430,0),(560,130),(735,298),(790,350),(846,436),(850,500),(868,560),(906,612)]+root[::-1]+[(520,690),(300,400)])
soft=poly([(200,0),(1000,0),(1000,560)]+root[::-1]+[(480,696),(200,560)],16)
nearU=nearU*np.clip(soft*1.6-.3,0,1)
farU=poly([(700,120),(800,120),(968,440),(972,500),(945,560),(936,584),(860,584),(846,520),(842,440),(800,366),(740,312),(690,240)])
wingkill=np.maximum(poly([(200,0),(790,0),(846,436),(850,500),(868,560),(906,612)]+root[::-1]+[(520,694),(200,560)]),farU)
under=cut(U,1-wingkill)
backpoly=poly([(540,560),(700,500),(950,500),(950,640),(868,660),(780,700),(660,722),(585,712)],6)
body=over(cut(D,backpoly),under)
# take the painted feet off (they are their own part)
feet=poly([(540,825),(598,800),(612,792),(640,800),(662,806),(700,826),(690,850),(660,895),(560,895),(540,860)])
bellyline=poly([(500,700),(1000,700),(900,840),(760,842),(690,832),(640,812),(600,801),(560,806),(500,822)])
fm=feet*(1-shiftm(bellyline,-7)); foot=cut(U,poly([(540,825),(598,800),(616,790),(660,800),(700,822),(690,850),(660,895),(560,895),(540,860)])); body=cut(body,1-fm)
# tail
tl=halfplane((590,560),(575,860),34); tail=cut(body,tl); bodyT=cut(body,1-halfplane((525,560),(510,860),36))
# head: soft cut across the neck
hm=halfplane((1010,790),(905,560),70); hm=1-hm; hm=halfplane((880,560),(1000,800),64); hm=1-hm
head=cut(body,hm); torso=cut(bodyT,halfplane((985,520),(1090,760),60))
# near wing down
nd=poly([(540,520+256),(560,470+256),(585,420+256),(620,385+256),(690,350+256),(770,332+256),(840,334+256),(880,350+256),(886,372+256),(868,395+256),(884,432+256),(916,500+256),(930,540+256),(960,680+256),(1030,920+256-0),(1030,1023),(560,1023),(540,860)])
topfade=poly([(400,1100),(540,470+256),(575,440+256),(620,412+256),(690,384+256),(770,366+256),(830,362+256),(884,372+256),(884,372+256-30),(1100,372+226),(1100,1100)],13)
D2=rd('pigeon_down')
# the down wing runs off the shifted frame, so cut it in its own frame and remember the offset
nd2=poly([(540,520),(560,470),(585,420),(620,385),(690,350),(770,332),(840,334),(880,350),(888,368),(868,395),(884,432),(918,500),(932,540),(962,680),(1034,925),(1000,990),(560,990),(545,600)]); tf2=poly([(400,1100),(540,470),(575,440),(620,412),(690,384),(770,366),(830,362),(884,352),(1100,352),(1100,1100)],13)
wD=cut(D2,nd2*np.clip(tf2*1.5-.25,0,1))
feetD=poly([(455,555),(480,535),(520,520),(552,505),(560,560),(585,600),(560,606),(500,606),(455,580)]); wD=cut(wD,1-feetD)
fD=cut(D2,poly([(925,515),(960,500),(1000,470),(1024,448),(1050,470),(1062,540),(1110,790),(1020,800),(940,690)]))
hill=poly([(1000,0),(1200,300),(1100,380),(1060,430),(1035,452),(1000,480),(940,512),(900,520),(700,300)],3); fD=cut(fD,1-hill)
def rag(im,cuts,f=1.2):
    m=np.ones((H,W),np.float32)
    for c in cuts: m=np.minimum(m,1-poly(c,f))
    return cut(im,m)
wUr=rag(cut(U,nearU),[[(330,60),(362,82),(470,150),(640,262),(655,300),(520,232),(392,196),(330,130)],[(380,240),(430,262),(600,330),(612,352),(470,318),(400,296),(372,262)],[(455,408),(560,436),(640,440),(630,462),(520,462),(462,440)],[(520,560),(590,572),(640,590),(600,612),(536,608),(510,580)]])
wDr=rag(wD,[[(770,800),(790,700),(805,600),(850,612),(846,720),(838,850),(824,900),(790,890)],[(640,720),(700,650),(760,590),(778,606),(716,690),(690,730),(660,740)],[(880,930),(890,820),(893,640),(915,650),(925,800),(960,935),(930,950)]])
tailr=rag(tail,[[(280,740),(330,752),(480,760),(520,785),(400,800),(280,792)],[(300,846),(430,820),(540,792),(520,824),(430,870),(330,884)]])
R['pigeon']=dict(torso=torso,head=head,tail=tail,tailr=tailr,foot=foot,wU=cut(U,nearU),wD=wD,wUr=wUr,wDr=wDr,fU=cut(U,farU),fD=fD)
# ---------------- falcon ----------------
U=rd('peregrine'); D2=rd('peregrine_down'); OX,OY=-42,335; D=shift(D2,OX,OY); G=rd('peregrine_glide')
root=[(556,668),(600,650),(650,640),(710,640),(780,640),(840,632),(880,616),(908,604),(928,634)]
lead=[(730,280),(745,280),(850,390),(895,460),(886,510),(884,560),(905,590),(930,636)]
nearU=poly([(330,0),(450,20),(600,170)]+lead+root[::-1][1:]+[(540,690),(330,300)])*np.clip(poly([(200,0),(1000,0),(1000,590),(930,622)]+[(880,632),(780,650),(700,652),(620,656),(560,676),(200,740)],12)*1.6-.3,0,1)
farU=poly([(888,560),(1010,552),(1012,585),(985,602),(910,600)])
kill=np.maximum(poly([(200,0),(700,0)]+lead+[(908,606),(880,618),(780,640),(700,640),(620,646),(556,672),(200,740)]),farU)
under=cut(U,1-kill)
back=poly([(520,520),(640,480),(960,480),(960,600),(935,628),(880,640),(780,660),(700,668),(620,672),(540,690)],6)
yy,xx=np.mgrid[0:H,0:W].astype(np.float32); q=np.clip((xx-700)/250,0,1); q=q*q*(3-2*q); D=cv2.remap(D,xx,yy-q*24,cv2.INTER_LINEAR); body=over(cut(D,back),under)
feet=poly([(400,900),(395,800),(420,765),(470,785),(520,772),(552,770),(575,790),(590,812),(560,840),(470,890)]); bl=poly([(300,700),(900,700),(900,900),(640,836),(585,826),(566,790),(552,772),(500,782),(440,792),(300,810)])
tl=halfplane((470,560),(440,860),34)*(1-feet*(1-poly([(100,600),(600,600),(600,768),(440,776),(100,840)],1))); tail=cut(body,tl); bodyT=cut(body,np.maximum(1-halfplane((410,560),(385,860),36),feet))
hm=1-halfplane((905,540),(985,850),60); head=cut(body,hm); torso=cut(bodyT,halfplane((985,540),(1075,850),60))
wU=cut(U,nearU)
nd=poly([(628,400),(640,370),(700,330),(790,300),(880,285),(935,290),(960,300),(930,340),(918,390),(935,430),(958,460),(966,500),(960,540),(905,700),(860,780),(700,940),(520,940),(520,760),(600,560),(640,470),(636,440)])*np.clip(poly([(300,1100),(560,420),(640,392),(700,362),(790,335),(880,322),(925,322),(1200,322),(1200,1100)],13)*1.5-.25,0,1)
wD=cut(D2,nd); wD=cut(wD,1-poly([(440,440),(560,420),(628,425),(632,480),(560,540),(440,540)]))
gn=poly([(100,260),(240,260),(560,360),(700,395),(770,430),(810,480),(885,516),(890,560),(850,590),(700,600),(610,580),(400,480),(100,380)])*np.clip(poly([(0,0),(900,0),(900,540),(860,560),(760,575),(690,580),(610,572),(500,640),(0,640)],12)*1.6-.3,0,1)
wG=cut(G,gn); fG=cut(G,poly([(1062,500),(1200,490),(1470,460),(1470,500),(1300,570),(1130,575),(1110,540)])); 
wUr=rag(wU,[[(330,70),(400,120),(560,250),(600,300),(470,230),(350,160)],[(360,250),(470,300),(560,340),(560,368),(430,330)],[(430,440),(560,430),(580,460),(480,480)]])
wDr=rag(wD,[[(600,940),(640,880),(760,740),(800,700),(770,790),(680,900),(640,940)],[(520,790),(600,700),(700,600),(720,610),(620,740),(530,830)]])
tailr=rag(tail,[[(140,770),(300,742),(420,720),(430,736),(300,770),(150,800)]])
dive=rd('peregrine_dive')
R['falcon']=dict(torso=torso,head=head,tail=tail,tailr=tailr,wU=wU,wD=wD,wG=wG,wUr=wUr,wDr=wDr,fU=cut(U,farU),fG=fG,dive=dive)
for b in R:
    for k in R[b]: R[b][k]=np.clip(R[b][k],0,255)
pickle.dump(R,open('art/rig.pkl','wb'))
if __name__=='__main__':
    def onto(im): a=im[...,3:]/255; return (im[...,:3]*a+np.array((200,170,140))*(1-a)).astype(np.uint8)
    for b in R:
        t=[]
        for k,v in R[b].items():
            c=cv2.resize(onto(v),(512,341),interpolation=cv2.INTER_AREA); cv2.putText(c,b+' '+k,(6,18),0,.5,(0,0,200),1,cv2.LINE_AA); t.append(c)
        bodyall=over(over(over(R[b]['tail'],R[b]['torso']),R[b]['head']),R[b].get('foot',R[b]['head'])); c=cv2.resize(onto(bodyall),(512,341),interpolation=cv2.INTER_AREA); cv2.putText(c,'assembled no wings',(6,18),0,.5,(0,0,200),1); t.append(c)
        allw=over(over(R[b]['fU'],bodyall),R[b]['wU']); c=cv2.resize(onto(allw),(512,341),interpolation=cv2.INTER_AREA); t.append(c)
        while len(t)%4: t.append(np.full_like(t[0],90))
        cv2.imwrite(f'shots/rig-{b}.jpg',np.vstack([np.hstack(t[i:i+4]) for i in range(0,len(t),4)]))

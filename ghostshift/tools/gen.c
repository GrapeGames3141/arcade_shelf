// Room designer: random rooms per theme, kept only when they need every porter and every gate, and the theme's own idea matters.
// gen <theme> <seed> <seconds> <keep>
#include "gs.h"
#include <time.h>
static uint64_t rs; static inline double rnd(){ rs^=rs<<13; rs^=rs>>7; rs^=rs<<17; return (rs>>11)*(1.0/9007199254740992.0); } static int ri(int a,int b){ return a+(int)(rnd()*(b-a+1)); } static int ch(double p){ return rnd()<p; }
static char G[12][16]; static int gw,gh;
static void base(int iw,int ih){ gw=iw+2;gh=ih+2; for(int y=0;y<gh;y++) for(int x=0;x<gw;x++) G[y][x]=(x==0||y==0||x==gw-1||y==gh-1)?'#':'.'; }
static int freec(int*x,int*y,int edge){ for(int i=0;i<300;i++){ *x=ri(1,gw-2);*y=ri(1,gh-2); if(G[*y][*x]!='.') continue; if(edge&&G[*y-1][*x]!='#'&&G[*y+1][*x]!='#'&&G[*y][*x-1]!='#'&&G[*y][*x+1]!='#') continue; return 1; } return 0; }
static int put(char c,int edge){ int x,y; if(!freec(&x,&y,edge)) return 0; G[y][x]=c; return 1; }
static int gates; 
static void vwall(int x,int y0,int y1,char door){ int d=ri(y0,y1); for(int y=y0;y<=y1;y++) G[y][x]=y==d?door:'#'; }
static void hwall(int y,int x0,int x1,char door){ int d=ri(x0,x1); for(int x=x0;x<=x1;x++) G[y][x]=x==d?door:'#'; }
static void layout(int gmax){ gates=0; int st=ri(0,5); 
  #define DOOR (gates<gmax&&ch(.8)?(char)('A'+gates++):'.')
  if(st==1||st==4){ int x=ri(3,gw-4); vwall(x,1,gh-2,DOOR); if(st==4&&gh>=7){ int y=ri(3,gh-4); if(ch(.5)){ if(x-1>=2) hwall(y,1,x-1,DOOR); } else if(gw-2-x>=2) hwall(y,x+1,gw-2,DOOR); } }
  if(st==2&&gh>=7){ int y=ri(3,gh-4); hwall(y,1,gw-2,DOOR); }
  if(st==3&&gw>=10){ int x=ri(3,gw/2-1),x2=ri(x+3,gw-4); if(x2<=gw-4){ vwall(x,1,gh-2,DOOR); vwall(x2,1,gh-2,DOOR); } }
  if(st==5){ int cw=ri(1,3),chh=ri(1,2),left=ch(.5),top=ch(.5); int x=left?cw+1:gw-2-cw,y=top?chh+1:gh-2-chh; for(int j=top?1:y;j<=(top?y:gh-2);j++) G[j][x]='#'; for(int i=left?1:x;i<=(left?x:gw-2);i++) G[y][i]='#'; if(ch(.5)) G[top?ri(1,chh):ri(y+1,gh-2)][x]=DOOR; else G[y][left?ri(1,cw):ri(x+1,gw-2)]=DOOR; } }
static int lift(char c,int n){ for(int i=0;i<60;i++){ int s=ri(0,3); if(s==3&&ch(.8)) s=0; int ok=1; if(s==0||s==3){ int y=s==0?0:gh-1,x=ri(1,gw-1-n),d=s==0?1:-1; for(int j=0;j<n;j++) if(G[y][x+j]!='#'||G[y+d][x+j]!='.') ok=0; if(!ok) continue; for(int j=0;j<n;j++) G[y][x+j]=c; return 1; } int x=s==1?0:gw-1,y=ri(1,gh-1-n),d=s==1?1:-1; for(int j=0;j<n;j++) if(G[y+j][x]!='#'||G[y+j][x+d]!='.') ok=0; if(!ok) continue; for(int j=0;j<n;j++) G[y+j][x]=c; return 1; } return 0; }
static void out(char*b){ char*p=b; for(int y=0;y<gh;y++){ if(y)*p++='/'; for(int x=0;x<gw;x++)*p++=G[y][x]; } *p=0; }
typedef struct { double sc; char txt[700]; int sig; } Hit; static Hit H[400]; static int nh;
static int cmp(const void*a,const void*b){ double d=((Hit*)b)->sc-((Hit*)a)->sc; return d<0?-1:d>0; }
int main(int argc,char**v){ int th=atoi(v[1]); rs=88172645463325252ull^(atoll(v[2])*0x9E3779B97F4A7C15ull); double secs=atof(v[3]); int keep=atoi(v[4]); int kk=argc>5?atoi(v[5]):2; Mem M; int cap=kk>2||th==4?2500000:900000; memnew(&M,cap); time_t t0=time(0); long tried=0,solved=0; 
  while(difftime(time(0),t0)<secs){ tried++; char rnds[32]=""; int k=kk; int gm=th==0?2:th==3?1:2; if(th==4){ // two halves of one mirrored hall
      int half=k==2?3:ri(3,4),ih=k==2?ri(4,5):ri(4,6); base(half*2+1,ih); int c=half+1; for(int y=1;y<=ih;y++) G[y][c]=ch(.35)?'#':'.'; if(ch(.4)) for(int y=1;y<=ih;y++) G[y][c]='#'; int nf=ri(0,3); for(int i=0;i<nf;i++){ int x=ri(1,half),y=ri(1,ih); G[y][x]='o'; if(ch(.6)) G[y][gw-1-x]='o'; } if(ch(.5)){ int y=ri(1,ih); if(G[y][c]=='#') G[y][c]='A'; } int x=ri(1,half),y=ri(1,ih); if(G[y][x]!='.'||G[y][gw-1-x]!='.') continue; G[y][x]='S'; G[y][gw-1-x]='s'; gates=0; for(int q=0;q<gh;q++) for(int p=0;p<gw;p++) if(G[q][p]=='A') gates=1; }
    else { int iw=th==0?ri(6,9):th==3?ri(7,10):ri(7,10),ih=ri(4,6); if(k==3){ iw=ri(6,8); ih=ri(4,5);} base(iw,ih); layout(gm); int nf=ri(0,th==2?6:4); for(int i=0;i<nf;i++) put('o',0); if(!put('S',1)) continue; }
    int liftl=0; char lc; if(th==0){ if(!put('p',0)) continue; if(gates<2&&ch(.6)){ lc='1'+gates; gates++; } else lc='L'; if(!lift(lc,1)) continue; }
    if(th==1){ if(!put('R',0)) continue; if(ch(.35)&&!put(ch(.5)?'r':'q',0)) continue; if(ch(.2)&&!put('R',0)) continue; if(gates<2&&ch(.4)){ lc='1'+gates; gates++; } else lc='L'; if(!lift(lc,1)) continue; }
    if(th==2){ if(!put('p',0)) continue; if(gates<2&&ch(.5)){ lc='1'+gates; gates++; } else lc='L'; if(!lift(lc,1)) continue;
#if 0
 int x,y; if(!freec(&x,&y,0)) continue; int d=ri(1,4),n=0,cx=x,cy=y; while(strchr(".abcABx",G[cy+DY[d]][cx+DX[d]])&&G[cy+DY[d]][cx+DX[d]]){ cx+=DX[d];cy+=DY[d];n++; if(n>8)break; } if(n<2) continue; G[y][x]='m'; sprintf(rnds,"%c%d",AC[d],n); if(ch(.5)){ int d2=d<3?(ch(.5)?3:4):(ch(.5)?1:2),m=0; int ex=cx,ey=cy; while(G[ey+DY[d2]][ex+DX[d2]]=='.'){ ex+=DX[d2];ey+=DY[d2];m++; if(m>5)break; } if(m>=2) sprintf(rnds,"%c%d%c%d",AC[d],n,AC[d2],m); }
#endif
 }
    if(th==3){ int x,y,vert=ch(.4),ok=0; for(int i=0;i<60&&!ok;i++){ if(!freec(&x,&y,0)) break; if(vert?G[y+1][x]=='.':G[y][x+1]=='.') ok=1; } if(!ok) continue; G[y][x]='G'; if(vert) G[y+1][x]='G'; else G[y][x+1]='G'; if(gates<2&&ch(.4)){ lc='1'+gates; gates++; } else lc='L'; if(!lift(lc,ch(.75)?2:1)) continue; if(ch(.2)&&!put('q',0)) continue; }
    if(th==4){ char o=ch(.45)?'p':ch(.5)?'R':'p'; if(ch(.3)){ int x,y,ok=0; for(int i=0;i<60&&!ok;i++){ if(!freec(&x,&y,0)) break; if(G[y][x+1]=='.') ok=1; } if(!ok) continue; G[y][x]='G';G[y][x+1]='G'; if(!lift('L',2)) continue; } else { if(!put(o,0)) continue; if(ch(.35)&&!put(ch(.5)?'p':'q',0)) continue; if(gates<2&&ch(.5)){ lc='1'+gates; gates++; } else lc='L'; if(!lift(lc,1)) continue; } }
    if(th==5||th==6){
#if 0
 int nb=ri(2,6); if(ch(.5)){ int y=ri(1,gh-2),x=ri(1,gw-2),vert=ch(.5); for(int i=0;i<(vert?gh-2:gw-2);i++){ int a=vert?x:1+i,b=vert?1+i:y; if(G[b][a]=='.') G[b][a]=ch(.75)?'x':'o'; } } else for(int i=0;i<nb;i++) put('x',0);
#endif
 if(!put(ch(.6)?'p':'R',0)) continue; if(ch(.35)&&!put(ch(.5)?'q':'r',0)) continue; if(gates<2&&ch(.5)){ lc='1'+gates; gates++; } else lc='L'; if(!lift(lc,1)) continue; }
    if(th==7){ int x,y,vert=ch(.3),ok=0; for(int i=0;i<60&&!ok;i++){ if(!freec(&x,&y,0)) break; if(vert?G[y+1][x]=='.':G[y][x+1]=='.') ok=1; } if(!ok) continue; G[y][x]='G'; if(vert) G[y+1][x]='G'; else G[y][x+1]='G'; if(gates<2&&ch(.6)){ lc='1'+gates; gates++; } else lc='L'; if(!lift(lc,2)) continue; int nb=ri(1,5); for(int i=0;i<nb;i++) put('x',0); }
    int okp=1; for(int i=0;i<gates&&okp;i++){ int two=ch(k==3?.35:.12); for(int j=0;j<=two;j++) if(!put('a'+i,0)) okp=0; } if(!okp) continue; if(!gates&&th!=1&&th!=3&&th!=4&&th!=5&&th!=6) continue;
    char map[256]; out(map); Room R; if(!parse(&R,map,rnds,k)) continue; if(R.start<0) continue; Sol S; { Room Q=R; Q.npat=0; RELAX=1; Sol S0; solve(&Q,1,&M,60,cap,&S0); RELAX=0; if(!S0.ok) continue; } if(k>1){ Room Q=R; Q.npat=0; Sol S1; solve(&Q,k-1,&M,60,cap,&S1); if(S1.ok||!S1.full) continue; } solve(&R,k,&M,42,cap,&S); if(!S.ok||S.T<8) continue; solved++;
    // every gate and its plate must matter
    int useless=0; for(int i=0;i<gates&&!useless;i++){ Room Q=R; for(int c=0;c<R.n;c++){ if(R.g[c]=='A'+i) Q.g[c]='.'; if(R.g[c]=='1'+i) Q.g[c]='L'; } Sol S2; solve(&Q,k,&M,S.T,cap,&S2); if(S2.ok&&S2.T>=S.T) useless=1; } if(useless) continue;
    int gain=0; if(th==2||th==5||th==6){ char keepG[12][16]; memcpy(keepG,G,sizeof G); int T0=S.T; double bs=-1; Room BR; Sol BS; char bm[256],br[32]=""; int bg=0; int tries=th==2?14:16; for(int q=0;q<tries;q++){ memcpy(G,keepG,sizeof G); char rr[32]=""; if(th==6){ int nb=ri(2,6); for(int i=0;i<nb;i++) put('x',0); } if(th==2||th==6){ int x,y; if(!freec(&x,&y,0)) continue; int d=ri(1,4),n=0,cx=x,cy=y; while(strchr(".abcABx",G[cy+DY[d]][cx+DX[d]])&&G[cy+DY[d]][cx+DX[d]]){ cx+=DX[d];cy+=DY[d];n++; if(n>8)break; } if(n<2) continue; G[y][x]='m'; sprintf(rr,"%c%d",AC[d],n); if(ch(.6)){ int d2=d<3?(ch(.5)?3:4):(ch(.5)?1:2),m=0; int ex=cx,ey=cy; while(G[ey+DY[d2]][ex+DX[d2]]=='.'){ ex+=DX[d2];ey+=DY[d2];m++; if(m>5)break; } if(m>=2) sprintf(rr,"%c%d%c%d",AC[d],n,AC[d2],m); } }
      else { if(ch(.55)){ int vert=ch(.5),y=ri(1,gh-2),x=ri(1,gw-2); for(int i=0;i<(vert?gh-2:gw-2);i++){ int a=vert?x:1+i,b=vert?1+i:y; if(G[b][a]=='.') G[b][a]=ch(.8)?'x':'o'; } } else { int nb=ri(2,8); for(int i=0;i<nb;i++) put('x',0); } }
      char mp[256]; out(mp); Room Q; if(!parse(&Q,mp,rr,k)||Q.nb>14) continue; Sol S2; solve(&Q,k,&M,T0+16,cap,&S2); if(!S2.ok) continue; int gn=S2.T-T0; if(gn<2) continue; double sc2=gn*1.5+S2.T*.3; if(sc2>bs){ bs=sc2; BR=Q; BS=S2; strcpy(bm,mp); strcpy(br,rr); bg=gn; } } if(bs<0) continue; R=BR; S=BS; strcpy(map,bm); strcpy(rnds,br); gain=bg; }
    Ev e; int fl; replay(&R,k,S.tape,0,&e,&fl); int lin=linear(&R,k,S.tape,S.T); double sc=S.T*.5+e.pass*1.5+e.push*.3;
    if(th==1){ if(e.roll<2) continue; sc+=e.stop*4+e.roll; if(!e.stop&&ch(.7)) continue; } if(th==2) sc+=gain*1.5+e.held; if(th==3){ if(e.duo<2) continue; sc+=e.duo; } if(th==7){ if(e.duo<2||!e.crack) continue; sc+=e.duo+e.crack; } if(th==4){ sc+=e.duo*1.5+e.stop*2; if(k==1&&S.T<9) continue; } if(th==5) sc+=gain*1.5+e.stop*2; if(th==6){ if(!R.nb||!R.npat||!e.seen) continue; sc+=gain*1.5+e.stop*2+e.held*.3; }
    if(lin) sc+=3; if(S.T>32) sc-=(S.T-32); int sig=S.T*1000+e.pass*100+e.push*7+gw; int dup=0; for(int i=0;i<nh;i++) if(H[i].sig==sig){ dup=1; if(sc>H[i].sc) { dup=2+i; } } if(dup==1) continue; int at=dup>=2?dup-2:nh<400?nh++:-1; if(at<0){ qsort(H,nh,sizeof(Hit),cmp); if(sc<H[399].sc) continue; at=399; } H[at].sc=sc;H[at].sig=sig; sprintf(H[at].txt,"%.1f|%d|T%d lin%d push%d roll%d stop%d duo%d pass%d held%d seen%d crack%d gain%d mv%d|%s|%s|%s%s%s%s%s",sc,k,S.T,lin,e.push,e.roll,e.stop,e.duo,e.pass,e.held,e.seen,e.crack,gain,S.moves,rnds,map,S.tape[0],k>1?",":"",k>1?S.tape[1]:"",k>2?",":"",k>2?S.tape[2]:""); }
  qsort(H,nh,sizeof(Hit),cmp); for(int i=0;i<nh&&i<keep;i++) printf("%s\n",H[i].txt); fprintf(stderr,"theme %d: tried %ld, sound %ld, kept %d\n",th,tried,solved,nh); }

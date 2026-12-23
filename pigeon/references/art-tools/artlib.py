"""Cuts the painted atlases into single trimmed sprites."""
import cv2,numpy as np,pickle
from paths import S
GR={'street_park_props_atlas':(4,3,'lamp hydrant shelter bikes bench drinker fountain birdstatue flowers hedge slide gazebo'),
'rail_river_props_atlas':(4,3,'subway loco stack signal2 gantrycrane tug barge ferry bollard lifering buoy platform'),
'urban_obstacles_atlas':(4,3,'tlight tlightbar signsq signround scaffold hoist bus van2 barricade pole banner bridge'),
'district_obstacles_atlas':(4,2,'signal catenary crossing cabinet crane mast pier lampwall'),
'rooftop_props_atlas':(4,3,'ac tank chimney dish hut solar greenhouse billboard antenna turbine cafe tarp'),
'transition_props_atlas':(4,2,'gate fence quay tower pillars buffer loading hoarding'),
'landmark_atlas':(4,2,'clock towercrane station stadium bigfountain suspension wheel pavilion'),
'event_decorations_atlas':(4,2,'racebanner lanterns bulbs bunting flags timing redbanner bulbflags'),
'ambient_life_atlas':(4,3,'car taxi van bus2 couple jogger dogwalker worker laundry flagpole cat flock'),
'park_tree_atlas':(0,0,''),'building_facade_atlas':(0,0,'')}
def trim(im,p=3):
    ys,xs=np.where(im[...,3]>14)
    y0,y1,x0,x1=max(0,ys.min()-p),min(im.shape[0],ys.max()+1+p),max(0,xs.min()-p),min(im.shape[1],xs.max()+1+p)
    return im[y0:y1,x0:x1].copy(),(x0,y0)
def build():
    L={}
    for a,(c,r,names) in GR.items():
        im=cv2.imread(S+a+'.png',-1); H,W=im.shape[:2]
        if c:
            # assign connected blobs to grid cells by centroid, so nothing is cut at a cell edge
            m=(im[...,3]>14).astype(np.uint8); m=cv2.dilate(m,np.ones((9,9)))
            n,lab,st,cen=cv2.connectedComponentsWithStats(m); names=names.split()
            own={}
            for k in range(1,n):
                cx,cy=cen[k]; own.setdefault(min(r-1,int(cy/H*r))*c+min(c-1,int(cx/W*c)),[]).append(k)
            for i,nm in enumerate(names):
                q=im.copy(); keep=np.isin(lab,own.get(i,[])); q[~keep]=0; L[nm],_=trim(q)
        else: L[a]=im
    t=L.pop('park_tree_atlas'); H,W=t.shape[:2]
    for i,(x0,x1) in enumerate([(0,.352),(.365,.492),(.512,.742),(.742,1)]):
        q=t.copy(); q[:,:int(x0*W)]=0; q[:,int(x1*W):]=0; L['tree%d'%i],_=trim(q)
    t=L.pop('building_facade_atlas'); m=(t[...,3]>14).astype(np.uint8); n,lab,st,cen=cv2.connectedComponentsWithStats(m); big=sorted([k for k in range(1,n) if st[k][4]>20000],key=lambda k:st[k][0]); print('facades',t.shape,len(big))
    for i,k in enumerate(big):
        q=t.copy(); q[lab!=k]=0; L['fac%d'%i],_=trim(q,0)
    return L
if __name__=='__main__':
    L=build(); pickle.dump(L,open('art/lib.pkl','wb')); print(len(L))
    cells=[]
    for k,v in L.items():
        h,w=v.shape[:2]; s=min(210/w,190/h); q=cv2.resize(v,(max(1,int(w*s)),max(1,int(h*s))),interpolation=cv2.INTER_AREA); c=np.full((225,220,3),(200,170,140),np.uint8); a=q[...,3:]/255.
        y=205-q.shape[0]; x=(220-q.shape[1])//2; c[y:y+q.shape[0],x:x+q.shape[1]]=(q[...,:3]*a+c[y:y+q.shape[0],x:x+q.shape[1]]*(1-a)).astype(np.uint8); cv2.putText(c,f'{k} {w}x{h}',(4,220),0,.42,(0,0,0),1,cv2.LINE_AA); cells.append(c)
    while len(cells)%9: cells.append(np.full_like(cells[0],90))
    cv2.imwrite('shots/lib.jpg',np.vstack([np.hstack(cells[i:i+9]) for i in range(0,len(cells),9)]))

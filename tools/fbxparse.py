import struct,zlib,sys
def parse(path):
    d=open(path,'rb').read(); ver=struct.unpack('<I',d[23:27])[0]; big=ver>=7500
    def rd_node(o):
        if big: end,np,pl=struct.unpack('<QQQ',d[o:o+24]);o+=24
        else: end,np,pl=struct.unpack('<III',d[o:o+12]);o+=12
        nl=d[o];o+=1
        if end==0: return None,o
        name=d[o:o+nl].decode('latin1');o+=nl
        props=[]
        for _ in range(np):
            t=chr(d[o]);o+=1
            if t=='Y':v=struct.unpack('<h',d[o:o+2])[0];o+=2
            elif t=='C':v=d[o]!=0;o+=1
            elif t=='I':v=struct.unpack('<i',d[o:o+4])[0];o+=4
            elif t=='F':v=struct.unpack('<f',d[o:o+4])[0];o+=4
            elif t=='D':v=struct.unpack('<d',d[o:o+8])[0];o+=8
            elif t=='L':v=struct.unpack('<q',d[o:o+8])[0];o+=8
            elif t in 'SR':l=struct.unpack('<I',d[o:o+4])[0];o+=4;v=d[o:o+l];o+=l;v=v.decode('latin1') if t=='S' else v
            elif t in 'fdlib':
                n,enc,cl=struct.unpack('<III',d[o:o+12]);o+=12;raw=d[o:o+cl];o+=cl
                if enc==1:raw=zlib.decompress(raw)
                fmt={'f':'f','d':'d','l':'q','i':'i','b':'B'}[t];v=list(struct.unpack('<%d%s'%(n,fmt),raw))
            else: raise Exception('type '+t+' at %d'%o)
            props.append(v)
        kids=[]
        while o<end:
            k,o=rd_node(o)
            if k is None:break
            kids.append(k)
        return {'n':name,'p':props,'c':kids},end
    o=27;top=[]
    while o<len(d)-100:
        k,o=rd_node(o)
        if k is None:break
        top.append(k)
    return ver,top
def show(n,depth=0,maxd=3,out=sys.stdout):
    ps=[]
    for p in n['p']:
        if isinstance(p,list):ps.append('[%d]'%len(p))
        elif isinstance(p,bytes):ps.append('<%dB>'%len(p))
        else:ps.append(repr(p)[:60])
    print('  '*depth+n['n'],' '.join(ps),file=out)
    if depth<maxd:
        seen={}
        for c in n['c']:
            seen[c['n']]=seen.get(c['n'],0)+1
            if seen[c['n']]<=3: show(c,depth+1,maxd,out)
            elif seen[c['n']]==4: print('  '*(depth+1)+'... more '+c['n'],file=out)
if __name__=='__main__':
    ver,top=parse(sys.argv[1]);print('version',ver)
    for t in top: show(t,0,int(sys.argv[2]) if len(sys.argv)>2 else 2)

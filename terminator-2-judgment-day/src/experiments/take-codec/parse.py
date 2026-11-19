import sys
def parse(path):
    b=open(path,'rb').read()
    frames=(b[4]|b[5]<<8|b[6]<<16|b[7]<<24)+1; mem=b[8]|b[9]<<8
    s=10; out=[]
    for f in range(frames):
        c=b[s]|b[s+1]<<8; s+=2
        w=[]
        for i in range(c):
            w.append((b[s]|b[s+1]<<8, b[s+2])); s+=3
        ac=b[s]|b[s+1]<<8; s+=2
        a=[(b[s+2*i], b[s+2*i+1]) for i in range(ac)]; s+=2*ac
        out.append((w,a))
    return b[:10], mem, out

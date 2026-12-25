function Un(e,t,n,i=0){if(g.track)return g.track.solid?.(e,t,n);if(g.inside)return
@@<<< !!g.inside.blocked?.(e,t,n)
@@||| !1
@@===  g.inside.blocked(e,t,n)
@@>>> ;for(let s of $l(e,n)){if(t>s.y+s.H+8||t<s.y-3)continue;let[o,r]=Pn(s,e,n);for(let a of s.m.col){if(t>s.y+a[5]*(a[5]>9?s.sy:1)+i||t<s.y+a[4]-i)continue;let c=o-a[0],l=r-a[1];if(a[6]){let f=Math.cos(a[6]),h=Math.sin(a[6]),u=c*f-l*h;l=c*h+l*f,c=u}if(Math.abs(c)<a[2]+i&&Math.abs(l)<a[3]+i)return s}}return null}
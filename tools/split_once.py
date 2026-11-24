# one-time split of baldy.html into src/ (kept for reference; src/ is now the source of truth)
import os
L=open('baldy.html').read().split('\n')
cuts=[(499,'ui_sun'),(523,'terrain_data'),(625,'park_kickers'),(701,'render_setup'),(768,'terrain_mesh'),(914,'tracks'),(936,'trees'),(1088,'lifts'),(1225,'helicopter'),(1238,'skis'),(1267,'rider_model'),(1511,'rider_mixamo'),(1679,'cloth'),(1770,'state_feel'),(1824,'physics'),(2096,'body_pose'),(2156,'spray'),(2178,'cameras'),(2238,'sound'),(2255,'recording'),(2269,'systems'),(2325,'world_career'),(2364,'cars'),(2461,'bootpack'),(2501,'npc'),(2551,'editor_types'),(2622,'rails'),(2686,'rail_gardens'),(2693,'editor_core'),(2853,'hud_minimap'),(2929,'heli_map'),(2986,'heli_map_3d'),(3112,'input'),(3159,'menu'),(3167,'settings'),(3260,'menu_customizer'),(3316,'loop_init')]
os.makedirs('src/js',exist_ok=True)
open('src/style.css','w').write('\n'.join(L[6:366])+'\n')  # lines 7..366
page=L[0:6]+['/*@css*/']+L[366:498]+['//@js']+L[3371:]
open('src/page.html','w').write('\n'.join(page))
for i,(st,nm) in enumerate(cuts):
    en=cuts[i+1][0] if i+1<len(cuts) else 3372
    open('src/js/%02d_%s.js'%(i*2+10,nm),'w').write('\n'.join(L[st-1:en-1])+'\n')

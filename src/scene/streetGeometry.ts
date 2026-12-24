// Small static batches. The dynamic actors, vehicles and water live in the main scene.
import { Color3, DynamicTexture, Material, Mesh, Scene, ShadowGenerator, StandardMaterial, Texture, Vector3, VertexData } from '@babylonjs/core'

export type Pt = [number, number, number]
export type UV = [number, number, number, number]
export type Brush = CanvasRenderingContext2D
export const unitUV: UV = [0, 0, 1, 1]
export const white = 0xffffff
export function seed(initial: number) {
  let state = initial >>> 0
  return () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296)
}
export function paint(scene: Scene, name: string, width: number, height: number, draw: (c: Brush) => void) {
  if (typeof document === 'undefined') return null // simulation and mesh tests can run in Node
  const tex = new DynamicTexture(name, {width, height}, scene, true, Texture.TRILINEAR_SAMPLINGMODE)
  draw(tex.getContext() as unknown as Brush)
  tex.wrapU = tex.wrapV = Texture.WRAP_ADDRESSMODE
  tex.anisotropicFilteringLevel = 8
  tex.update()
  return tex
}
type Options = {
  texture?: DynamicTexture | null
  casts?: boolean
  cutout?: boolean
  blend?: boolean
  glow?: number
  shine?: number
  matte?: boolean
}
export class StreetBatch {
  private positions: number[] = []
  private colors: number[] = []
  private normals: number[] = []
  private uv: number[] = []
  private indices: number[] = []
  private options: Options
  readonly material: StandardMaterial
  private parts = 0
  constructor(private scene: Scene, private shadows: ShadowGenerator, name: string, options: Options = {}) {
    this.options = options
    const mat = this.material = new StandardMaterial('hw.'+name, scene)
    mat.diffuseTexture = options.texture ?? null
    const shine = options.shine ?? 0.025
    mat.specularColor = new Color3(shine,shine,shine)
    mat.specularPower = 56
    if (options.blend || options.cutout) {
      mat.backFaceCulling = false
      if (mat.diffuseTexture) mat.diffuseTexture.hasAlpha = true
      mat.useAlphaFromDiffuseTexture = true
      mat.transparencyMode = options.blend ? Material.MATERIAL_ALPHABLEND : Material.MATERIAL_ALPHATEST
      mat.alphaCutOff = 0.45
      mat.twoSidedLighting = true
    }
    if (options.matte) {
      mat.disableLighting = true
      mat.emissiveColor.setAll(1)
    }
    this.light(0)
  }
  light(night: number) {
    if (this.options.glow) this.material.emissiveColor.setAll(this.options.glow * (0.12 + 0.88 * night))
  }
  private vertex(x:number,y:number,z:number,nx:number,ny:number,nz:number,color:number,k:number,u:number,v:number) {
    this.positions.push(x,y,z)
    this.normals.push(nx,ny,nz)
    this.colors.push(((color >> 16) & 255)*k/255, ((color >> 8) & 255)*k/255, (color & 255)*k/255,1)
    this.uv.push(u,v)
  }
  // Plane specified by a bottom-left corner plus its right and up axes.
  quad(p:Pt, right:Pt, up:Pt, color=white, uv:UV=unitUV, lower=1, upper=1) {
    let nx=up[1]*right[2]-up[2]*right[1], ny=up[2]*right[0]-up[0]*right[2], nz=up[0]*right[1]-up[1]*right[0]
    const inv = 1/Math.hypot(nx,ny,nz)
    nx*=inv; ny*=inv; nz*=inv
    const i = this.positions.length/3
    const [x,y,z]=p, [a,b,c]=right, [d,e,f]=up
    this.vertex(x,y,z,nx,ny,nz,color,lower,uv[0],uv[1])
    this.vertex(x+a,y+b,z+c,nx,ny,nz,color,lower,uv[2],uv[1])
    this.vertex(x+a+d,y+b+e,z+c+f,nx,ny,nz,color,upper,uv[2],uv[3])
    this.vertex(x+d,y+e,z+f,nx,ny,nz,color,upper,uv[0],uv[3])
    this.indices.push(i,i+1,i+2,i,i+2,i+3)
    if (i>60000) this.flush()
  }
  floor(x:number,z:number,w:number,d:number,y:number,color=white, tileX=1,tileZ=1) {
    this.quad([x-w/2,y,z-d/2],[w,0,0],[0,0,d],color,[0,0,tileX,tileZ])
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,color:number,base=0.9) {
    const a=x-w/2, b=y-h/2, c=z-d/2
    this.quad([a,b,c],[w,0,0],[0,h,0],color,unitUV,base)
    this.quad([a+w,b,c+d],[-w,0,0],[0,h,0],color,unitUV,base)
    this.quad([a+w,b,c],[0,0,d],[0,h,0],color,unitUV,base)
    this.quad([a,b,c+d],[0,0,-d],[0,h,0],color,unitUV,base)
    this.quad([a,b+h,c],[w,0,0],[0,0,d],color)
    this.quad([a,b,c+d],[w,0,0],[0,0,-d],color,unitUV,base,base)
  }
  rod(p:Pt,q:Pt,r:number,color:number,r2=r,n=7,caps=false) {
    const dir=new Vector3(q[0]-p[0],q[1]-p[1],q[2]-p[2]).normalize()
    const a=Vector3.Cross(dir,Math.abs(dir.y)<0.9?Vector3.UpReadOnly:Vector3.RightReadOnly).normalize()
    const b=Vector3.Cross(dir,a)
    const origin=this.positions.length/3
    for(let j=0;j<n;j++){
      const t=j*Math.PI*2/n, u=Math.cos(t), v=Math.sin(t)
      const x=a.x*u+b.x*v, y=a.y*u+b.y*v, z=a.z*u+b.z*v
      this.vertex(p[0]+r*x,p[1]+r*y,p[2]+r*z,x,y,z,color,.86,j/n,0)
      this.vertex(q[0]+r2*x,q[1]+r2*y,q[2]+r2*z,x,y,z,color,1,j/n,1)
      const i=origin+j*2, k=origin+((j+1)%n)*2
      this.indices.push(i,i+1,k+1,i,k+1,k)
    }
    if(caps) for(let end=0;end<=1;end++) {
      const i0=this.positions.length/3, sign=end===1?1:-1
      for(let j=0;j<n;j++){
        const i=(origin+2*j+end)*3
        this.vertex(this.positions[i],this.positions[i+1],this.positions[i+2],dir.x*sign,dir.y*sign,dir.z*sign,color,1,0,0)
        if(j>=2) {
          if (end) this.indices.push(i0,i0+j,i0+j-1)
          else this.indices.push(i0,i0+j-1,i0+j)
        }
      }
    }
    if(origin>60000) this.flush()
  }
  cylinder(x:number,y:number,z:number,r:number,h:number,color:number,r2=r,n=12) {
    this.rod([x,y-h/2,z],[x,y+h/2,z],r,color,r2,n,true)
  }
  flush(freeze=true): Mesh | undefined {
    if(!this.positions.length) return
    const data=new VertexData()
    data.positions=this.positions; data.normals=this.normals; data.colors=this.colors
    data.uvs=this.uv; data.indices=this.indices
    const mesh=new Mesh(this.material.name+'.'+this.parts++,this.scene)
    data.applyToMesh(mesh)
    mesh.material=this.material
    mesh.isPickable=false
    mesh.receiveShadows=!this.options.matte
    if(this.options.casts) this.shadows.addShadowCaster(mesh,false)
    if (freeze) mesh.freezeWorldMatrix()
    this.positions=[];this.normals=[];this.uv=[];this.indices=[];this.colors=[]
    return mesh
  }
}

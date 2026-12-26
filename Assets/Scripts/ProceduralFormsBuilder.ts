import {
  CANVAS_HEIGHT_CM,
  CANVAS_WIDTH_CM,
  FORM_PALETTES,
  FormId,
  PALETTE_DAB_LOCAL_OFFSETS_CM,
  SUN_ARC_HALF_SPAN_CM,
  SUN_ARC_Z_CM,
  SUN_STOP_ORDER,
  SunStopId,
  Vec3,
  clamp01,
  enforceLinearLuminanceFloor,
  evaluateSculptureVertexColor,
  evaluateSunArcY,
  hexToLinearRgb,
  sampleAppleStemCenterline,
  sampleFormBodyProfile,
  sampleMugHandleCenterline,
} from "./Core/StillLifeLogic";

type RgbaTuple = [number, number, number, number];

function createVertexColorBuilder(): MeshBuilder {
  const builder = new MeshBuilder([
    { name: "position", components: 3 },
    { name: "normal", components: 3, normalized: true },
    { name: "color", components: 4 },
  ]);
  builder.topology = MeshTopology.Triangles;
  builder.indexType = MeshIndexType.UInt16;
  return builder;
}

function addBoxShaded(
  builder: MeshBuilder,
  indices: number[],
  cx: number,
  cy: number,
  cz: number,
  hw: number,
  hh: number,
  hd: number,
  faceColors: {
    posX: RgbaTuple;
    negX: RgbaTuple;
    posY: RgbaTuple;
    negY: RgbaTuple;
    posZ: RgbaTuple;
    negZ: RgbaTuple;
  },
  baseIdx: number
): number {
  const x0 = cx - hw;
  const x1 = cx + hw;
  const y0 = cy - hh;
  const y1 = cy + hh;
  const z0 = cz - hd;
  const z1 = cz + hd;

  const verts: number[] = [];
  let vi = baseIdx;

  const face = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    n: [number, number, number],
    col: RgbaTuple
  ): void => {
    verts.push(
      ...p0,
      ...n,
      ...col,
      ...p1,
      ...n,
      ...col,
      ...p2,
      ...n,
      ...col,
      ...p3,
      ...n,
      ...col
    );
    indices.push(vi, vi + 1, vi + 2, vi, vi + 2, vi + 3);
    vi += 4;
  };

  face([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0], faceColors.posX);
  face([x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0], [-1, 0, 0], faceColors.negX);
  face([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], faceColors.posY);
  face([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], faceColors.negY);
  face([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], faceColors.posZ);
  face([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], faceColors.negZ);

  builder.appendVerticesInterleaved(verts);
  return vi;
}

function appendDirectionalLathe(
  builder: MeshBuilder,
  profile: Array<[number, number]>,
  radialSegments: number,
  colorFn: (normal: Vec3) => RgbaTuple,
  baseIdx: number
): number {
  const N = profile.length;
  const R = radialSegments + 1;
  let vi = baseIdx;
  const startIdx = vi;

  const slopeNormals: Array<[number, number]> = [];
  for (let i = 0; i < N; i++) {
    const prev = profile[Math.max(0, i - 1)];
    const next = profile[Math.min(N - 1, i + 1)];
    const dr = next[0] - prev[0];
    const dy = next[1] - prev[1];
    const len = Math.hypot(dr, dy) || 1;
    slopeNormals.push([dy / len, -dr / len]);
  }

  for (let i = 0; i < N; i++) {
    const [r, y] = profile[i];
    const [nr, ny] = slopeNormals[i];
    for (let j = 0; j <= radialSegments; j++) {
      const th = (j / radialSegments) * Math.PI * 2;
      const cosT = Math.cos(th);
      const sinT = Math.sin(th);
      const px = r * cosT;
      const pz = r * sinT;
      const nx = nr * cosT;
      const nz = nr * sinT;
      const col = colorFn({ x: nx, y: ny, z: nz });
      builder.appendVerticesInterleaved([px, y, pz, nx, ny, nz, ...col]);
      vi++;
    }
  }

  const indices: number[] = [];
  for (let i = 0; i < N - 1; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const bl = startIdx + i * R + j;
      const br = startIdx + i * R + (j + 1);
      const tl = startIdx + (i + 1) * R + j;
      const tr = startIdx + (i + 1) * R + (j + 1);
      indices.push(bl, tl, tr, bl, tr, br);
    }
  }

  // Bottom cap
  const botCenterIdx = vi;
  const botCol = colorFn({ x: 0, y: -1, z: 0 });
  builder.appendVerticesInterleaved([0, profile[0][1], 0, 0, -1, 0, ...botCol]);
  vi++;
  for (let j = 0; j < radialSegments; j++) {
    indices.push(botCenterIdx, startIdx + j, startIdx + j + 1);
  }

  // Top cap
  const topRingStart = startIdx + (N - 1) * R;
  const topCenterIdx = vi;
  const topCol = colorFn({ x: 0, y: 1, z: 0 });
  builder.appendVerticesInterleaved([0, profile[N - 1][1], 0, 0, 1, 0, ...topCol]);
  vi++;
  for (let j = 0; j < radialSegments; j++) {
    indices.push(topCenterIdx, topRingStart + j + 1, topRingStart + j);
  }

  builder.appendIndices(indices);
  return vi;
}

function appendDirectionalTube(
  builder: MeshBuilder,
  path: Array<[number, number, number]>,
  radiusFn: (t: number) => number,
  radialSegments: number,
  colorFn: (normal: Vec3) => RgbaTuple,
  baseIdx: number
): number {
  const N = path.length;
  const R = radialSegments + 1;
  let vi = baseIdx;
  const startIdx = vi;

  const normalize3 = (v: [number, number, number]): [number, number, number] => {
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  };
  const cross3 = (
    a: [number, number, number],
    b: [number, number, number]
  ): [number, number, number] => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];

  const tangents: Array<[number, number, number]> = [];
  for (let i = 0; i < N; i++) {
    const prev = path[Math.max(0, i - 1)];
    const next = path[Math.min(N - 1, i + 1)];
    tangents.push(normalize3([next[0] - prev[0], next[1] - prev[1], next[2] - prev[2]]));
  }

  let refUp: [number, number, number] =
    Math.abs(tangents[0][2]) < 0.85 ? [0, 0, 1] : [0, 1, 0];
  let curN = normalize3(cross3(tangents[0], refUp));
  let curB = normalize3(cross3(tangents[0], curN));

  const frames: Array<{ n: [number, number, number]; b: [number, number, number] }> = [
    { n: curN, b: curB },
  ];
  for (let i = 1; i < N; i++) {
    const t = tangents[i];
    const dotTN = t[0] * curN[0] + t[1] * curN[1] + t[2] * curN[2];
    const proj: [number, number, number] = [
      curN[0] - t[0] * dotTN,
      curN[1] - t[1] * dotTN,
      curN[2] - t[2] * dotTN,
    ];
    if (Math.hypot(proj[0], proj[1], proj[2]) > 1e-5) {
      curN = normalize3(proj);
    }
    curB = normalize3(cross3(t, curN));
    frames.push({ n: curN, b: curB });
  }

  for (let i = 0; i < N; i++) {
    const tNorm = i / Math.max(1, N - 1);
    const radius = radiusFn(tNorm);
    const p = path[i];
    const n = frames[i].n;
    const b = frames[i].b;
    for (let j = 0; j <= radialSegments; j++) {
      const th = (j / radialSegments) * Math.PI * 2;
      const c = Math.cos(th);
      const s = Math.sin(th);
      const nx = n[0] * c + b[0] * s;
      const ny = n[1] * c + b[1] * s;
      const nz = n[2] * c + b[2] * s;
      const col = colorFn({ x: nx, y: ny, z: nz });
      builder.appendVerticesInterleaved([
        p[0] + nx * radius,
        p[1] + ny * radius,
        p[2] + nz * radius,
        nx,
        ny,
        nz,
        ...col,
      ]);
      vi++;
    }
  }

  const indices: number[] = [];
  for (let i = 0; i < N - 1; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const bl = startIdx + i * R + j;
      const br = startIdx + i * R + (j + 1);
      const tl = startIdx + (i + 1) * R + j;
      const tr = startIdx + (i + 1) * R + (j + 1);
      indices.push(bl, br, tr, bl, tr, tl);
    }
  }
  builder.appendIndices(indices);
  return vi;
}

function appendSphereScaled(
  builder: MeshBuilder,
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  ry: number,
  rz: number,
  latSteps: number,
  lonSteps: number,
  colorFn: (normal: Vec3) => RgbaTuple,
  baseIdx: number
): number {
  let vi = baseIdx;
  const startIdx = vi;
  const cols = lonSteps + 1;

  for (let lat = 0; lat <= latSteps; lat++) {
    const phi = (lat / latSteps) * Math.PI;
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);
    for (let lon = 0; lon <= lonSteps; lon++) {
      const theta = (lon / lonSteps) * Math.PI * 2;
      const nx = sinP * Math.cos(theta);
      const ny = cosP;
      const nz = sinP * Math.sin(theta);
      const col = colorFn({ x: nx, y: ny, z: nz });
      builder.appendVerticesInterleaved([
        cx + nx * rx,
        cy + ny * ry,
        cz + nz * rz,
        nx,
        ny,
        nz,
        ...col,
      ]);
      vi++;
    }
  }

  const indices: number[] = [];
  for (let lat = 0; lat < latSteps; lat++) {
    for (let lon = 0; lon < lonSteps; lon++) {
      const a = startIdx + lat * cols + lon;
      const b = a + cols;
      const c = a + 1;
      const d = b + 1;
      indices.push(a, c, b, c, d, b);
    }
  }
  builder.appendIndices(indices);
  return vi;
}

function appendSphere(
  builder: MeshBuilder,
  cx: number,
  cy: number,
  cz: number,
  radius: number,
  latSteps: number,
  lonSteps: number,
  colorFn: (normal: Vec3) => RgbaTuple,
  baseIdx: number
): number {
  return appendSphereScaled(
    builder,
    cx,
    cy,
    cz,
    radius,
    radius,
    radius,
    latSteps,
    lonSteps,
    colorFn,
    baseIdx
  );
}

/**
 * Procedural MeshBuilder generator for Still Life:
 *  - Matte wooden tabletop board + geometric A-frame wooden tabletop easel (BlendMode.Disabled)
 *  - Matte wooden artist palette (with 3 form-matched gouache pigment dabs) + studio paintbrush
 *  - 24 x 18 cm UV-mapped canvas quads
 *  - Rest-normal directional 3D sculptures (Mug, Apple, Vase) + 5 cm LightBuddy3D
 *  - Static 18.4 cm sun arc, 4 symmetric luminous ring markers, and warm-gold SunOrb + halo
 */
@component
export class ProceduralFormsBuilder extends BaseScriptComponent {
  @input
  @allowUndefined
  vertexColorMaterial: Material;

  @input
  @allowUndefined
  easelWoodFrame: SceneObject;

  @input
  @allowUndefined
  tabletopBoardHost: SceneObject;

  @input
  @allowUndefined
  palettePropHost: SceneObject;

  @input
  @allowUndefined
  paintbrushPropHost: SceneObject;

  @input
  @allowUndefined
  canvasStandIn: SceneObject;

  @input
  @allowUndefined
  canvasStandInCrossfade: SceneObject;

  @input
  @allowUndefined
  canvasCornerTicks: SceneObject;

  @input
  @allowUndefined
  canvasArGuideOverlay: SceneObject;

  @input
  @allowUndefined
  sculptureMeshHost: SceneObject;

  @input
  @allowUndefined
  lightBuddyHost: SceneObject;

  @input
  @allowUndefined
  sunArcTrackHost: SceneObject;

  @input
  @allowUndefined
  sunOrbCoreHost: SceneObject;

  @input
  @allowUndefined
  sunOrbHaloHost: SceneObject;

  @input
  @allowUndefined
  sunMarkerFarLeftHost: SceneObject;

  @input
  @allowUndefined
  sunMarkerUpperLeftHost: SceneObject;

  @input
  @allowUndefined
  sunMarkerUpperRightHost: SceneObject;

  @input
  @allowUndefined
  sunMarkerFarRightHost: SceneObject;

  private sculptureRmv: RenderMeshVisual | null = null;
  private sculptureMat: Material | null = null;
  private lightBuddyRmv: RenderMeshVisual | null = null;
  private lightBuddyMat: Material | null = null;
  private sunOrbCoreMat: Material | null = null;
  private sunOrbHaloRmv: RenderMeshVisual | null = null;
  private sunOrbHaloMat: Material | null = null;
  private sunOrbHaloIdleMesh: RenderMesh | null = null;
  private sunOrbHaloHoverMesh: RenderMesh | null = null;

  private sunMarkerIdleMesh: RenderMesh | null = null;
  private sunMarkerHoverMesh: RenderMesh | null = null;
  private sunMarkerRmvs: Partial<Record<SunStopId, RenderMeshVisual>> = {};

  private paletteRmv: RenderMeshVisual | null = null;
  private paintbrushRmv: RenderMeshVisual | null = null;
  private lastPaletteForm: FormId | null = null;
  private lastBrushTipHex: string = "";

  private currentForm: FormId = "mug";
  private currentSun: SunStopId = "upper-left";
  private appliedSculptureOpacity = 1.0;
  private appliedSculptureHoverBoost = 0.0;
  private appliedLightBuddyOpacity = 1.0;
  private sunOrbHovered = false;

  private initialized = false;

  public onAwake(): void {
    this.ensureBuilt();
  }

  public ensureBuilt(): void {
    if (this.initialized) return;
    if (!this.vertexColorMaterial) {
      console.error("[ProceduralFormsBuilder] Missing vertexColorMaterial input.");
      return;
    }

    this.buildTabletopBoard();
    this.buildEaselWoodFrame();
    this.attachCanvasQuads();
    this.buildSunArcOrbAndMarkers();
    this.ensureSculptureVisuals();
    this.updatePaletteForm("mug");
    this.updatePaintbrushTipColor(FORM_PALETTES.mug.baseHex);
    this.initialized = true;
  }

  private createOpaqueMatteMaterial(): Material {
    const mat = this.vertexColorMaterial.clone();
    mat.mainPass.blendMode = BlendMode.Disabled;
    mat.mainPass.depthTest = true;
    mat.mainPass.depthWrite = true;
    return mat;
  }

  private buildTabletopBoard(): void {
    if (!this.tabletopBoardHost) return;
    const builder = createVertexColorBuilder();
    const indices: number[] = [];
    let vi = 0;

    // TabletopBoard sits at local position (0, -11.52, -0.62) rotated (+15, 0, 0) so its local
    // coordinate space is 100% level horizontally with the living-room floor (Y_floor = -122 cm).
    // High-density solid natural maple/beech studio wood minimizes background bleed on SPECS 27.
    const solidMaple = {
      posX: [0.64, 0.50, 0.34, 1.0] as RgbaTuple,
      negX: [0.57, 0.44, 0.30, 1.0] as RgbaTuple,
      posY: [0.74, 0.59, 0.41, 1.0] as RgbaTuple,
      negY: [0.48, 0.37, 0.25, 1.0] as RgbaTuple,
      posZ: [0.69, 0.55, 0.37, 1.0] as RgbaTuple,
      negZ: [0.53, 0.41, 0.28, 1.0] as RgbaTuple,
    };
    const solidBeech = {
      posX: [0.58, 0.45, 0.30, 1.0] as RgbaTuple,
      negX: [0.52, 0.40, 0.27, 1.0] as RgbaTuple,
      posY: [0.67, 0.53, 0.36, 1.0] as RgbaTuple,
      negY: [0.44, 0.34, 0.23, 1.0] as RgbaTuple,
      posZ: [0.62, 0.49, 0.33, 1.0] as RgbaTuple,
      negZ: [0.48, 0.37, 0.25, 1.0] as RgbaTuple,
    };
    const ceramicRest = {
      posX: [0.76, 0.70, 0.61, 1.0] as RgbaTuple,
      negX: [0.68, 0.62, 0.54, 1.0] as RgbaTuple,
      posY: [0.84, 0.78, 0.68, 1.0] as RgbaTuple,
      negY: [0.56, 0.51, 0.44, 1.0] as RgbaTuple,
      posZ: [0.79, 0.73, 0.64, 1.0] as RgbaTuple,
      negZ: [0.64, 0.58, 0.50, 1.0] as RgbaTuple,
    };

    // 1. Wide horizontal easel work shelf (47 cm wide x 13.6 cm deep x 1.1 cm thick, strictly behind UI buttons)
    vi = addBoxShaded(builder, indices, 0.0, -0.55, -5.55, 23.5, 0.55, 6.80, solidBeech, vi);
    vi = addBoxShaded(builder, indices, 0.0, -0.46, 1.15, 23.5, 0.46, 0.26, solidMaple, vi);
    // Ceramic brush rest on right side of shelf
    vi = addBoxShaded(builder, indices, 16.2, 0.28, -0.35, 1.35, 0.28, 0.55, ceramicRest, vi);

    // 2. Floor-standing A-frame studio easel horizontal cross-braces (well below UI buttons)
    // Mid-height structural stretcher connecting the two splayed front legs at Y = -30 cm
    vi = addBoxShaded(builder, indices, 0.0, -30.0, -1.35, 15.8, 1.15, 0.85, solidBeech, vi);
    // Lower H-frame cross-brace near the floor at Y = -74 cm
    vi = addBoxShaded(builder, indices, 0.0, -74.0, -2.75, 20.6, 1.25, 0.95, solidBeech, vi);
    // Front-to-back stabilizer beam tying lower front brace to rear floor leg at Y = -74 cm
    vi = addBoxShaded(builder, indices, 0.0, -74.0, -15.4, 1.05, 1.10, 12.6, solidBeech, vi);

    // 3. Three grounded floor foot blocks planted at Evening Room floor height (Y = -96.0 cm => Y_world ~ -113.8 cm)
    vi = addBoxShaded(builder, indices, -23.0, -96.0, -3.5, 1.9, 0.8, 2.2, solidBeech, vi);
    vi = addBoxShaded(builder, indices, 23.0, -96.0, -3.5, 1.9, 0.8, 2.2, solidBeech, vi);
    vi = addBoxShaded(builder, indices, 0.0, -96.0, -32.0, 1.9, 0.8, 2.4, solidBeech, vi);

    builder.appendIndices(indices);

    const legColor = (n: Vec3): RgbaTuple =>
      n.z > 0.25
        ? [0.69, 0.55, 0.37, 1.0]
        : n.y > 0.2
          ? [0.73, 0.58, 0.40, 1.0]
          : [0.55, 0.43, 0.29, 1.0];

    // Left front splayed floor leg
    vi = appendDirectionalTube(
      builder,
      [
        [-12.65, -0.4, -0.4],
        [-16.1, -32.0, -1.4],
        [-19.6, -64.0, -2.5],
        [-23.0, -96.0, -3.5],
      ],
      () => 1.18,
      6,
      legColor,
      vi
    );

    // Right front splayed floor leg
    vi = appendDirectionalTube(
      builder,
      [
        [12.65, -0.4, -0.4],
        [16.1, -32.0, -1.4],
        [19.6, -64.0, -2.5],
        [23.0, -96.0, -3.5],
      ],
      () => 1.18,
      6,
      legColor,
      vi
    );

    // Rear tripod support floor leg
    vi = appendDirectionalTube(
      builder,
      [
        [0.0, 0.2, -10.8],
        [0.0, -32.0, -17.9],
        [0.0, -64.0, -25.0],
        [0.0, -96.0, -32.0],
      ],
      () => 1.15,
      6,
      legColor,
      vi
    );

    const rmv =
      (this.tabletopBoardHost.getComponent("Component.RenderMeshVisual") as RenderMeshVisual | null) ??
      (this.tabletopBoardHost.createComponent("Component.RenderMeshVisual") as RenderMeshVisual);
    rmv.mainMaterial = this.createOpaqueMatteMaterial();
    builder.updateMesh();
    rmv.mesh = builder.getMesh();
  }

  private buildEaselWoodFrame(): void {
    if (!this.easelWoodFrame) return;
    const builder = createVertexColorBuilder();
    const indices: number[] = [];
    let vi = 0;

    // High-density solid natural maple / beechwood frame (linear RGB 0.44..0.74 for crisp opacity)
    const lightBirch = {
      posX: [0.65, 0.51, 0.35, 1.0] as RgbaTuple,
      negX: [0.58, 0.45, 0.31, 1.0] as RgbaTuple,
      posY: [0.75, 0.60, 0.42, 1.0] as RgbaTuple,
      negY: [0.50, 0.39, 0.26, 1.0] as RgbaTuple,
      posZ: [0.70, 0.56, 0.38, 1.0] as RgbaTuple,
      negZ: [0.54, 0.42, 0.28, 1.0] as RgbaTuple,
    };

    const trimAmber = {
      posX: [0.58, 0.45, 0.30, 1.0] as RgbaTuple,
      negX: [0.52, 0.40, 0.27, 1.0] as RgbaTuple,
      posY: [0.68, 0.54, 0.37, 1.0] as RgbaTuple,
      negY: [0.45, 0.35, 0.23, 1.0] as RgbaTuple,
      posZ: [0.63, 0.49, 0.33, 1.0] as RgbaTuple,
      negZ: [0.49, 0.38, 0.25, 1.0] as RgbaTuple,
    };

    vi = addBoxShaded(builder, indices, -12.65, -0.35, -0.62, 0.85, 11.20, 0.68, lightBirch, vi);
    vi = addBoxShaded(builder, indices, 12.65, -0.35, -0.62, 0.85, 11.20, 0.68, lightBirch, vi);

    vi = addBoxShaded(builder, indices, 0.0, 0.65, -1.28, 1.05, 11.8, 0.55, trimAmber, vi);
    vi = addBoxShaded(builder, indices, 0.0, 9.72, -0.08, 2.45, 0.68, 0.78, trimAmber, vi);

    vi = addBoxShaded(builder, indices, 0.0, 7.6, -0.75, 12.1, 0.64, 0.44, trimAmber, vi);
    vi = addBoxShaded(builder, indices, 0.0, -7.8, -0.75, 12.1, 0.64, 0.44, trimAmber, vi);

    vi = addBoxShaded(builder, indices, 0.0, -9.55, 0.28, 13.7, 0.62, 1.18, lightBirch, vi);
    vi = addBoxShaded(builder, indices, 0.0, -9.08, 1.22, 13.7, 0.38, 0.26, trimAmber, vi);

    builder.appendIndices(indices);
    const kickstandCurve: Array<[number, number, number]> = [
      [0.0, 7.8, -1.55],
      [0.0, 2.4, -4.85],
      [0.0, -3.0, -8.15],
      [0.0, -8.35, -11.45],
    ];
    appendDirectionalTube(
      builder,
      kickstandCurve,
      () => 1.05,
      6,
      (n) => (n.y > 0.2 ? [0.68, 0.54, 0.37, 1.0] : [0.55, 0.43, 0.29, 1.0]),
      vi
    );

    const rmv =
      (this.easelWoodFrame.getComponent("Component.RenderMeshVisual") as RenderMeshVisual | null) ??
      (this.easelWoodFrame.createComponent("Component.RenderMeshVisual") as RenderMeshVisual);
    rmv.mainMaterial = this.createOpaqueMatteMaterial();
    builder.updateMesh();
    rmv.mesh = builder.getMesh();
  }

  public updatePaletteForm(form: FormId): void {
    if (!this.palettePropHost || !this.vertexColorMaterial) return;
    if (this.lastPaletteForm === form && this.paletteRmv) return;
    this.lastPaletteForm = form;

    const builder = createVertexColorBuilder();
    let vi = 0;

    // Matte oiled maple/beechwood oval studio palette (~7.6 x 5.2 x 0.44 cm, high optical density)
    vi = appendSphereScaled(
      builder,
      0,
      0,
      0,
      3.8,
      2.6,
      0.24,
      10,
      20,
      (n) => {
        const topShade = n.z >= 0 ? 1.0 : 0.84;
        return [0.66 * topShade, 0.52 * topShade, 0.35 * topShade, 1.0];
      },
      vi
    );

    // Subtle darker wood thumb-hole ring at (-2.1, -1.05, +0.18)
    const holePts: Array<[number, number, number]> = [];
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      holePts.push([-2.1 + 0.56 * Math.cos(a), -1.05 + 0.44 * Math.sin(a), 0.18]);
    }
    vi = appendDirectionalTube(
      builder,
      holePts,
      () => 0.10,
      6,
      () => [0.34, 0.25, 0.17, 1.0],
      vi
    );

    // 3 raised matte gouache pigment dabs matched to FORM_PALETTES[form] (Base, Shadow, Highlight)
    const pal = FORM_PALETTES[form];
    const dabSpecs: Array<{ pos: Vec3; hex: string; rx: number; ry: number }> = [
      { pos: PALETTE_DAB_LOCAL_OFFSETS_CM[1], hex: pal.baseHex, rx: 0.76, ry: 0.64 },
      { pos: PALETTE_DAB_LOCAL_OFFSETS_CM[2], hex: pal.shadowHex, rx: 0.72, ry: 0.60 },
      { pos: PALETTE_DAB_LOCAL_OFFSETS_CM[3], hex: pal.highlightHex, rx: 0.70, ry: 0.58 },
    ];

    for (const dab of dabSpecs) {
      const lin = enforceLinearLuminanceFloor(hexToLinearRgb(dab.hex));
      vi = appendSphereScaled(
        builder,
        dab.pos.x,
        dab.pos.y,
        0.22,
        dab.rx,
        dab.ry,
        0.26,
        8,
        14,
        (n) => {
          const lift = 0.88 + 0.12 * Math.max(0, n.z);
          return [
            clamp01(lin.r * lift),
            clamp01(lin.g * lift),
            clamp01(lin.b * lift),
            1.0,
          ];
        },
        vi
      );
    }

    if (!this.paletteRmv) {
      this.paletteRmv =
        (this.palettePropHost.getComponent("Component.RenderMeshVisual") as RenderMeshVisual | null) ??
        (this.palettePropHost.createComponent("Component.RenderMeshVisual") as RenderMeshVisual);
      this.paletteRmv.mainMaterial = this.createOpaqueMatteMaterial();
    }
    builder.updateMesh();
    this.paletteRmv.mesh = builder.getMesh();
  }

  public updatePaintbrushTipColor(tipColorHex: string): void {
    if (!this.paintbrushPropHost || !this.vertexColorMaterial) return;
    if (this.lastBrushTipHex === tipColorHex && this.paintbrushRmv) return;
    this.lastBrushTipHex = tipColorHex;

    const tipLin = enforceLinearLuminanceFloor(hexToLinearRgb(tipColorHex));
    const builder = createVertexColorBuilder();

    // Origin (0,0,0) = bristle contact point; brush extends along local +Z to 16.6 cm
    const brushAxis: Array<[number, number, number]> = [
      [0, 0, 0.0],
      [0, 0, 0.45],
      [0, 0, 0.95],
      [0, 0, 2.05],
      [0, 0, 2.15],
      [0, 0, 3.40],
      [0, 0, 3.55],
      [0, 0, 7.20],
      [0, 0, 12.00],
      [0, 0, 16.60],
    ];

    const totalLen = 16.60;
    appendDirectionalTube(
      builder,
      brushAxis,
      (tNorm) => {
        const z = tNorm * totalLen;
        if (z < 0.45) return 0.08 + (z / 0.45) * 0.22; // tapered wet tip
        if (z < 2.05) return 0.30 + ((z - 0.45) / 1.60) * 0.06; // sable bristle belly
        if (z < 3.45) return 0.35; // metal ferrule
        if (z < 8.50) return 0.35 + ((z - 3.45) / 5.05) * 0.11; // ergonomic handle swell
        return Math.max(0.14, 0.46 - ((z - 8.50) / 8.10) * 0.30); // classic tapered tail
      },
      10,
      (n) => {
        const shade = 0.84 + 0.16 * Math.max(0, n.y * 0.7 + n.x * 0.5);
        return [shade, shade, shade, 1.0];
      },
      0
    );

    // Rebuild with exact material-zone colors along Z (pigment tip -> sable bristles -> nickel ferrule -> walnut handle)
    const zonedBuilder = createVertexColorBuilder();
    let vi = 0;

    // 1. Wet gouache pigment tip (Z: 0.0 -> 1.15 cm, generously visible)
    vi = appendDirectionalTube(
      zonedBuilder,
      [
        [0, 0, 0.0],
        [0, 0, 0.48],
        [0, 0, 1.15],
      ],
      (t) => 0.09 + 0.31 * Math.pow(t, 0.72),
      10,
      (n) => {
        const s = 0.90 + 0.10 * Math.max(0, n.y);
        return [clamp01(tipLin.r * s), clamp01(tipLin.g * s), clamp01(tipLin.b * s), 1.0];
      },
      vi
    );

    // 2. Natural golden-sable bristle base (Z: 1.12 -> 2.45 cm)
    vi = appendDirectionalTube(
      zonedBuilder,
      [
        [0, 0, 1.12],
        [0, 0, 1.78],
        [0, 0, 2.45],
      ],
      (t) => 0.40 + 0.06 * t,
      10,
      (n) => {
        const s = 0.86 + 0.14 * Math.max(0, n.y);
        return [0.54 * s, 0.40 * s, 0.25 * s, 1.0];
      },
      vi
    );

    // 3. Brushed bright satin-nickel ferrule (Z: 2.42 -> 3.95 cm)
    vi = appendDirectionalTube(
      zonedBuilder,
      [
        [0, 0, 2.42],
        [0, 0, 3.18],
        [0, 0, 3.95],
      ],
      () => 0.46,
      10,
      (n) => {
        const spec = 0.82 + 0.18 * Math.max(0, n.y * 0.7 + n.x * 0.5);
        return [0.70 * spec, 0.72 * spec, 0.75 * spec, 1.0];
      },
      vi
    );

    // 4. Matte lacquered birch wooden brush handle (Z: 3.92 -> 17.20 cm)
    vi = appendDirectionalTube(
      zonedBuilder,
      [
        [0, 0, 3.92],
        [0, 0, 8.20],
        [0, 0, 13.00],
        [0, 0, 17.20],
      ],
      (t) => (t < 0.35 ? 0.46 + 0.12 * (t / 0.35) : Math.max(0.18, 0.58 - 0.38 * ((t - 0.35) / 0.65))),
      10,
      (n) => {
        const s = 0.84 + 0.16 * Math.max(0, n.y);
        return [0.55 * s, 0.41 * s, 0.26 * s, 1.0];
      },
      vi
    );

    if (!this.paintbrushRmv) {
      this.paintbrushRmv =
        (this.paintbrushPropHost.getComponent("Component.RenderMeshVisual") as RenderMeshVisual | null) ??
        (this.paintbrushPropHost.createComponent("Component.RenderMeshVisual") as RenderMeshVisual);
      this.paintbrushRmv.mainMaterial = this.createOpaqueMatteMaterial();
    }
    zonedBuilder.updateMesh();
    this.paintbrushRmv.mesh = zonedBuilder.getMesh();
  }

  private buildUvQuadMesh(widthCm: number, heightCm: number): RenderMesh {
    const builder = new MeshBuilder([
      { name: "position", components: 3 },
      { name: "normal", components: 3, normalized: true },
      { name: "texture0", components: 2 },
    ]);
    builder.topology = MeshTopology.Triangles;
    builder.indexType = MeshIndexType.UInt16;

    const hw = widthCm * 0.5;
    const hh = heightCm * 0.5;

    builder.appendVerticesInterleaved([
      -hw, -hh, 0, 0, 0, 1, 0, 0,
       hw, -hh, 0, 0, 0, 1, 1, 0,
       hw,  hh, 0, 0, 0, 1, 1, 1,
      -hw,  hh, 0, 0, 0, 1, 0, 1,
    ]);
    builder.appendIndices([0, 1, 2, 0, 2, 3]);
    builder.updateMesh();
    return builder.getMesh();
  }

  private attachCanvasQuads(): void {
    const sharedQuad = this.buildUvQuadMesh(CANVAS_WIDTH_CM, CANVAS_HEIGHT_CM);
    const targets = [
      this.canvasStandIn,
      this.canvasStandInCrossfade,
      this.canvasCornerTicks,
      this.canvasArGuideOverlay,
    ];
    for (const host of targets) {
      if (!host) continue;
      const rmv = host.getComponent("Component.RenderMeshVisual") as RenderMeshVisual | null;
      if (rmv) {
        rmv.mesh = sharedQuad;
      }
    }
  }

  private buildMarkerRingMesh(majorRadiusCm: number, tubeRadiusCm: number, rgba: RgbaTuple): RenderMesh {
    const builder = createVertexColorBuilder();
    const ringPts: Array<[number, number, number]> = [];
    const segs = 24;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      ringPts.push([majorRadiusCm * Math.cos(a), majorRadiusCm * Math.sin(a), 0]);
    }
    appendDirectionalTube(builder, ringPts, () => tubeRadiusCm, 8, () => rgba, 0);
    builder.updateMesh();
    return builder.getMesh();
  }

  private buildSunArcOrbAndMarkers(): void {
    if (this.sunArcTrackHost) {
      const arcBuilder = createVertexColorBuilder();
      const arcPts: Array<[number, number, number]> = [];
      const steps = 36;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = -SUN_ARC_HALF_SPAN_CM + 2 * SUN_ARC_HALF_SPAN_CM * t;
        arcPts.push([x, evaluateSunArcY(x), SUN_ARC_Z_CM]);
      }

      appendDirectionalTube(
        arcBuilder,
        arcPts,
        () => 0.11,
        8,
        () => [0.94, 0.88, 0.70, 0.44],
        0
      );

      const arcRmv =
        (this.sunArcTrackHost.getComponent("Component.RenderMeshVisual") as RenderMeshVisual | null) ??
        (this.sunArcTrackHost.createComponent("Component.RenderMeshVisual") as RenderMeshVisual);
      const arcMat = this.vertexColorMaterial.clone();
      arcMat.mainPass.blendMode = BlendMode.Normal;
      arcMat.mainPass.depthWrite = false;
      arcRmv.mainMaterial = arcMat;
      arcBuilder.updateMesh();
      arcRmv.mesh = arcBuilder.getMesh();
    }

    // Build 4 symmetric hollow waveguide ring markers along the arc
    this.sunMarkerIdleMesh = this.buildMarkerRingMesh(1.02, 0.15, [0.98, 0.88, 0.58, 0.62]);
    this.sunMarkerHoverMesh = this.buildMarkerRingMesh(1.16, 0.18, [1.0, 0.92, 0.62, 0.95]);

    const markerHosts: Record<SunStopId, SceneObject | undefined> = {
      "far-left": this.sunMarkerFarLeftHost,
      "upper-left": this.sunMarkerUpperLeftHost,
      "upper-right": this.sunMarkerUpperRightHost,
      "far-right": this.sunMarkerFarRightHost,
    };

    for (const stop of SUN_STOP_ORDER) {
      const host = markerHosts[stop];
      if (!host) continue;
      const rmv =
        (host.getComponent("Component.RenderMeshVisual") as RenderMeshVisual | null) ??
        (host.createComponent("Component.RenderMeshVisual") as RenderMeshVisual);
      const mat = this.vertexColorMaterial.clone();
      mat.mainPass.blendMode = BlendMode.Screen;
      mat.mainPass.depthWrite = false;
      rmv.mainMaterial = mat;
      rmv.mesh = this.sunMarkerIdleMesh;
      this.sunMarkerRmvs[stop] = rmv;
    }

    if (this.sunOrbCoreHost) {
      const orbBuilder = createVertexColorBuilder();
      appendSphere(
        orbBuilder,
        0,
        0,
        0,
        1.3,
        16,
        22,
        (n) => {
          const rim = clamp01(0.45 + 0.55 * Math.max(0, n.z * 0.75 + n.y * 0.55));
          return [0.86 + 0.14 * rim, 0.58 + 0.24 * rim, 0.18 + 0.18 * rim, 1.0];
        },
        0
      );
      const orbRmv =
        (this.sunOrbCoreHost.getComponent("Component.RenderMeshVisual") as RenderMeshVisual | null) ??
        (this.sunOrbCoreHost.createComponent("Component.RenderMeshVisual") as RenderMeshVisual);
      this.sunOrbCoreMat = this.vertexColorMaterial.clone();
      orbRmv.mainMaterial = this.sunOrbCoreMat;
      orbBuilder.updateMesh();
      orbRmv.mesh = orbBuilder.getMesh();
    }

    if (this.sunOrbHaloHost) {
      const idleHaloBuilder = createVertexColorBuilder();
      appendSphere(
        idleHaloBuilder,
        0,
        0,
        0,
        1.9,
        14,
        18,
        () => [0.95, 0.72, 0.28, 0.22],
        0
      );
      idleHaloBuilder.updateMesh();
      this.sunOrbHaloIdleMesh = idleHaloBuilder.getMesh();

      const hoverHaloBuilder = createVertexColorBuilder();
      appendSphere(
        hoverHaloBuilder,
        0,
        0,
        0,
        2.18,
        14,
        18,
        () => [1.0, 0.85, 0.42, 0.46],
        0
      );
      hoverHaloBuilder.updateMesh();
      this.sunOrbHaloHoverMesh = hoverHaloBuilder.getMesh();

      this.sunOrbHaloRmv =
        (this.sunOrbHaloHost.getComponent("Component.RenderMeshVisual") as RenderMeshVisual | null) ??
        (this.sunOrbHaloHost.createComponent("Component.RenderMeshVisual") as RenderMeshVisual);
      this.sunOrbHaloMat = this.vertexColorMaterial.clone();
      this.sunOrbHaloMat.mainPass.blendMode = BlendMode.Screen;
      this.sunOrbHaloMat.mainPass.depthWrite = false;
      this.sunOrbHaloRmv.mainMaterial = this.sunOrbHaloMat;
      this.sunOrbHaloRmv.mesh = this.sunOrbHaloIdleMesh;
    }
  }

  public setSunMarkerState(stop: SunStopId, visible: boolean, hovered: boolean): void {
    const rmv = this.sunMarkerRmvs[stop];
    if (!rmv) return;
    rmv.enabled = visible;
    if (visible) {
      const targetMesh = hovered ? this.sunMarkerHoverMesh : this.sunMarkerIdleMesh;
      if (targetMesh) {
        rmv.mesh = targetMesh;
      }
    }
  }

  public setSunOrbHovered(hovered: boolean): void {
    this.sunOrbHovered = hovered;
    if (this.sunOrbHaloRmv) {
      const nextMesh = hovered ? this.sunOrbHaloHoverMesh : this.sunOrbHaloIdleMesh;
      if (nextMesh) {
        this.sunOrbHaloRmv.mesh = nextMesh;
      }
    }
  }

  public isSunOrbHovered(): boolean {
    return this.sunOrbHovered;
  }

  private ensureSculptureVisuals(): void {
    if (this.sculptureMeshHost && !this.sculptureRmv) {
      this.sculptureRmv =
        (this.sculptureMeshHost.getComponent("Component.RenderMeshVisual") as RenderMeshVisual | null) ??
        (this.sculptureMeshHost.createComponent("Component.RenderMeshVisual") as RenderMeshVisual);
      this.sculptureMat = this.vertexColorMaterial.clone();
      this.sculptureMat.mainPass.blendMode = BlendMode.Normal;
      this.sculptureRmv.mainMaterial = this.sculptureMat;
    }

    if (this.lightBuddyHost && !this.lightBuddyRmv) {
      this.lightBuddyRmv =
        (this.lightBuddyHost.getComponent("Component.RenderMeshVisual") as RenderMeshVisual | null) ??
        (this.lightBuddyHost.createComponent("Component.RenderMeshVisual") as RenderMeshVisual);
      this.lightBuddyMat = this.vertexColorMaterial.clone();
      this.lightBuddyMat.mainPass.blendMode = BlendMode.Normal;
      this.lightBuddyRmv.mainMaterial = this.lightBuddyMat;
    }
  }

  public rebuildSculptureAndBuddy(
    form: FormId,
    sun: SunStopId,
    sculptureAlpha: number = 1.0,
    buddyAlpha: number = 1.0,
    sculptureHoverBoost: number = 0.0
  ): void {
    this.ensureBuilt();
    this.ensureSculptureVisuals();

    this.currentForm = form;
    this.currentSun = sun;
    this.appliedSculptureHoverBoost = sculptureHoverBoost;
    this.updatePaletteForm(form);

    const sAlpha = clamp01(sculptureAlpha);
    const bAlpha = clamp01(buddyAlpha);
    this.appliedSculptureOpacity = sAlpha;
    this.appliedLightBuddyOpacity = bAlpha;

    const sculptureMesh = this.generateSculptureMesh(form, sun, sAlpha, sculptureHoverBoost);
    if (this.sculptureRmv) {
      this.sculptureRmv.mesh = sculptureMesh;
      this.sculptureRmv.enabled = sAlpha > 0.002;
    }
    if (this.sculptureMat) {
      this.sculptureMat.mainPass.depthWrite = sAlpha >= 0.98;
    }

    const canShareMesh =
      sculptureHoverBoost === 0 && Math.abs(sAlpha - bAlpha) <= 1e-4;
    const buddyMesh = canShareMesh
      ? sculptureMesh
      : this.generateSculptureMesh(form, sun, bAlpha, 0.0);
    if (this.lightBuddyRmv) {
      this.lightBuddyRmv.mesh = buddyMesh;
      this.lightBuddyRmv.enabled = bAlpha > 0.002;
    }
    if (this.lightBuddyMat) {
      this.lightBuddyMat.mainPass.depthWrite = bAlpha >= 0.98;
    }
  }

  public setSculptureOpacity(alpha: number): void {
    const a = clamp01(alpha);
    if (this.sculptureMat) {
      this.sculptureMat.mainPass.depthWrite = a >= 0.98;
    }
    if (this.sculptureRmv) {
      const visible = a > 0.002;
      this.sculptureRmv.enabled = visible;
      if (!visible) {
        this.appliedSculptureOpacity = 0.0;
        return;
      }
      if (Math.abs(a - this.appliedSculptureOpacity) > 0.012) {
        this.appliedSculptureOpacity = a;
        this.sculptureRmv.mesh = this.generateSculptureMesh(
          this.currentForm,
          this.currentSun,
          a,
          this.appliedSculptureHoverBoost
        );
      }
    }
  }

  public setLightBuddyOpacity(alpha: number): void {
    const a = clamp01(alpha);
    if (this.lightBuddyMat) {
      this.lightBuddyMat.mainPass.depthWrite = a >= 0.98;
    }
    if (this.lightBuddyRmv) {
      const visible = a > 0.002;
      this.lightBuddyRmv.enabled = visible;
      if (!visible) {
        this.appliedLightBuddyOpacity = 0.0;
        return;
      }
      if (Math.abs(a - this.appliedLightBuddyOpacity) > 0.012) {
        this.appliedLightBuddyOpacity = a;
        this.lightBuddyRmv.mesh = this.generateSculptureMesh(
          this.currentForm,
          this.currentSun,
          a,
          0.0
        );
      }
    }
  }

  public getAppliedSculptureOpacity(): number {
    return this.appliedSculptureOpacity;
  }

  public getAppliedLightBuddyOpacity(): number {
    return this.appliedLightBuddyOpacity;
  }

  private generateSculptureMesh(
    form: FormId,
    sun: SunStopId,
    alpha: number,
    hoverBoost: number
  ): RenderMesh {
    const builder = createVertexColorBuilder();
    const samples = sampleFormBodyProfile(form, 32);
    const profilePairs: Array<[number, number]> = samples.map((s) => [s.radiusCm, s.yCm]);

    const colorOf = (n: Vec3): RgbaTuple => {
      const c = evaluateSculptureVertexColor(n, sun);
      return [
        clamp01(c.r + hoverBoost),
        clamp01(c.g + hoverBoost),
        clamp01(c.b + hoverBoost),
        clamp01(alpha),
      ];
    };

    let vi = appendDirectionalLathe(builder, profilePairs, 28, colorOf, 0);

    if (form === "mug") {
      const handle2d = sampleMugHandleCenterline(20);
      const handle3d: Array<[number, number, number]> = handle2d.map((p) => [p.x, p.y, 0.0]);
      vi = appendDirectionalTube(builder, handle3d, () => 0.48, 12, colorOf, vi);
    } else if (form === "apple") {
      const stem2d = sampleAppleStemCenterline(10);
      const stem3d: Array<[number, number, number]> = stem2d.map((p) => [p.x, p.y, 0.0]);
      vi = appendDirectionalTube(builder, stem3d, (t) => 0.24 - 0.07 * t, 10, colorOf, vi);
    }

    builder.updateMesh();
    return builder.getMesh();
  }
}

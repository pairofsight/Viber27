import * as THREE from 'three';
import {
  HAIR_COLORS,
  HAIR_LIGHT_COLORS,
  OUTFIT_COLORS,
  SKIN_COLORS,
  resolveCustomization,
  type PlayerCustomization,
} from './player-options.ts';

export type { PlayerCustomization } from './player-options.ts';

export type PlayerMood = 'idle' | 'busy' | 'win' | 'down';

export interface PlayerRig {
  update: (timeSec: number, mood: PlayerMood) => void;
  setCustomization: (options: Partial<PlayerCustomization>) => void;
}

interface ArmRig {
  shoulder: THREE.Group;
  elbow: THREE.Group;
}

interface LegRig {
  hip: THREE.Group;
  knee: THREE.Group;
}

function createCodeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#101827';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#7dd3fc';
  context.font = '700 82px monospace';
  context.textAlign = 'center';
  context.fillText('</>', 256, 142);
  context.fillStyle = '#34d399';
  context.fillRect(42, 210, 178, 8);
  context.fillRect(238, 210, 92, 8);
  context.fillRect(348, 210, 118, 8);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createMonitorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 360;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#090d18';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#111827';
  context.fillRect(0, 0, 112, canvas.height);
  context.fillStyle = '#7dd3fc';
  context.fillRect(24, 38, 64, 8);
  context.fillRect(24, 72, 48, 8);
  context.fillRect(24, 106, 72, 8);
  context.fillStyle = '#34d399';
  context.fillRect(142, 42, 238, 11);
  context.fillRect(142, 82, 166, 8);
  context.fillStyle = '#a78bfa';
  context.fillRect(142, 122, 310, 8);
  context.fillRect(142, 162, 202, 8);
  context.fillStyle = '#fbbf24';
  context.fillRect(142, 202, 268, 8);
  context.fillStyle = '#fb7185';
  context.fillRect(142, 242, 132, 8);
  context.fillStyle = '#7dd3fc';
  context.fillRect(142, 282, 344, 8);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createPlayer(scene: THREE.Scene, isMobile: boolean): PlayerRig {
  const mats = {
    shirt: new THREE.MeshStandardMaterial({
      color: OUTFIT_COLORS.olive,
      roughness: 0.82,
      emissive: 0x0e1b12,
      emissiveIntensity: 0.18,
    }),
    shirtTrim: new THREE.MeshStandardMaterial({ color: 0x384b34, roughness: 0.76 }),
    skin: new THREE.MeshStandardMaterial({
      color: SKIN_COLORS.warm,
      roughness: 0.62,
      emissive: 0x241209,
      emissiveIntensity: 0.14,
    }),
    hair: new THREE.MeshStandardMaterial({ color: HAIR_COLORS.brown, roughness: 0.9 }),
    hairLight: new THREE.MeshStandardMaterial({ color: HAIR_LIGHT_COLORS.brown, roughness: 0.88 }),
    cap: new THREE.MeshStandardMaterial({ color: 0x3a3328, roughness: 0.9 }),
    capTrim: new THREE.MeshStandardMaterial({ color: 0x27221c, roughness: 0.86 }),
    pants: new THREE.MeshStandardMaterial({ color: 0x202b35, roughness: 0.84 }),
    shoes: new THREE.MeshStandardMaterial({ color: 0x4b535c, roughness: 0.82 }),
    shoeSole: new THREE.MeshStandardMaterial({ color: 0xd9dde2, roughness: 0.75 }),
    chair: new THREE.MeshStandardMaterial({ color: 0x151d27, roughness: 0.76 }),
    chairTrim: new THREE.MeshStandardMaterial({ color: 0x31606a, roughness: 0.58, metalness: 0.2 }),
    keyboard: new THREE.MeshStandardMaterial({
      color: 0x1c2b36,
      roughness: 0.42,
      emissive: 0x0b2630,
      emissiveIntensity: 0.65,
    }),
    key: new THREE.MeshStandardMaterial({ color: 0x4c6975, roughness: 0.5 }),
    eye: new THREE.MeshStandardMaterial({ color: 0x28201d, roughness: 0.56 }),
    sweat: new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0 }),
    desk: new THREE.MeshStandardMaterial({ color: 0x1a242e, roughness: 0.58, metalness: 0.16 }),
    deskEdge: new THREE.MeshStandardMaterial({ color: 0x31404d, roughness: 0.48, metalness: 0.2 }),
    monitorFrame: new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.42, metalness: 0.22 }),
    screen: new THREE.MeshBasicMaterial({ map: createMonitorTexture() }),
    lamp: new THREE.MeshStandardMaterial({ color: 0x424d58, roughness: 0.36, metalness: 0.55 }),
    lampGlow: new THREE.MeshBasicMaterial({ color: 0xffe8b8 }),
    mug: new THREE.MeshStandardMaterial({ color: 0xe8e3d8, roughness: 0.75 }),
    headsetBand: new THREE.MeshStandardMaterial({ color: 0x2c343f, roughness: 0.44, metalness: 0.42 }),
    headsetCup: new THREE.MeshStandardMaterial({ color: 0x171d24, roughness: 0.52, metalness: 0.3 }),
    laptop: new THREE.MeshStandardMaterial({
      color: 0x2a323c,
      roughness: 0.38,
      metalness: 0.44,
      emissive: 0x0a2230,
      emissiveIntensity: 0.5,
    }),
  };

  const sphereGeo = new THREE.SphereGeometry(1, 24, 16);
  const root = new THREE.Group();
  root.position.set(0, -2, 4.5);
  scene.add(root);

  const addPart = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pos: [number, number, number],
    scale: [number, number, number],
    parent: THREE.Object3D = root
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...pos);
    mesh.scale.set(...scale);
    mesh.castShadow = !isMobile;
    parent.add(mesh);
    return mesh;
  };

  const addSegment = (
    parent: THREE.Object3D,
    start: THREE.Vector3,
    end: THREE.Vector3,
    radius: number,
    material: THREE.Material
  ): THREE.Mesh => {
    const direction = new THREE.Vector3().subVectors(end, start);
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.72, radius, direction.length(), 10),
      material
    );
    mesh.position.copy(start).add(end).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    mesh.castShadow = !isMobile;
    parent.add(mesh);
    return mesh;
  };

  const torso = addPart(sphereGeo, mats.shirt, [0, 0, 0], [0.58, 0.72, isMobile ? 0.38 : 0.42]);
  addPart(sphereGeo, mats.shirt, [0, 0.56, 0.16], [0.38, 0.34, 0.26]);
  addPart(new THREE.CylinderGeometry(0.1, 0.12, 0.38, 16), mats.skin, [0, 0.8, 0], [1, 1, 1]);
  addPart(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 16), mats.shirtTrim, [0, 0.78, 0], [1, 1, 1]);

  const logoMat = new THREE.MeshBasicMaterial({
    map: createCodeTexture(),
    transparent: true,
    side: THREE.DoubleSide,
  });
  addPart(new THREE.PlaneGeometry(0.36, 0.18), logoMat, [0, -0.02, -0.43], [1, 1, 1]);

  const head = new THREE.Group();
  head.position.set(0, 1.25, 0);
  root.add(head);

  addPart(sphereGeo, mats.skin, [0, 0, 0], [0.265, 0.33, 0.265], head);
  addPart(sphereGeo, mats.skin, [-0.26, -0.02, 0], [0.055, 0.08, 0.055], head);
  addPart(sphereGeo, mats.skin, [0.26, -0.02, 0], [0.055, 0.08, 0.055], head);
  addPart(sphereGeo, mats.skin, [0, -0.045, -0.22], [0.21, 0.24, 0.1], head);

  for (const side of [-1, 1] as const) {
    addPart(sphereGeo, mats.eye, [side * 0.095, 0.015, -0.322], [0.025, 0.018, 0.012], head);
    addPart(new THREE.BoxGeometry(0.095, 0.012, 0.012), mats.hair, [side * 0.095, 0.052, -0.319], [1, 1, 1], head);
  }
  addPart(sphereGeo, mats.skin, [0, -0.045, -0.33], [0.052, 0.062, 0.08], head);
  addPart(new THREE.BoxGeometry(0.075, 0.012, 0.012), mats.eye, [0, -0.15, -0.32], [1, 1, 1], head);

  const capGroup = new THREE.Group();
  head.add(capGroup);
  addPart(
    new THREE.SphereGeometry(1, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.48),
    mats.cap,
    [0, 0.045, 0.005],
    [0.295, 0.34, 0.295],
    capGroup
  );
  addPart(new THREE.BoxGeometry(0.52, 0.055, 0.22), mats.capTrim, [0, 0.14, -0.27], [1, 1, 1], capGroup);

  const shortHair = new THREE.Group();
  head.add(shortHair);
  addPart(
    new THREE.SphereGeometry(1, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.48),
    mats.hair,
    [0, 0.045, 0.005],
    [0.29, 0.33, 0.29],
    shortHair
  );
  addPart(sphereGeo, mats.hair, [-0.18, -0.04, 0.035], [0.09, 0.17, 0.12], shortHair);
  addPart(sphereGeo, mats.hair, [0.18, -0.04, 0.035], [0.09, 0.17, 0.12], shortHair);
  addPart(sphereGeo, mats.hairLight, [-0.11, 0.22, -0.08], [0.08, 0.1, 0.14], shortHair);

  const curlyHair = new THREE.Group();
  head.add(curlyHair);
  for (const [x, y, z, scale] of [
    [-0.17, 0.15, 0.02, 0.11],
    [-0.08, 0.23, -0.01, 0.12],
    [0.02, 0.25, -0.02, 0.12],
    [0.13, 0.21, 0.01, 0.11],
    [0.21, 0.12, 0.04, 0.1],
    [-0.22, 0.04, 0.04, 0.1],
    [0.22, 0.02, 0.04, 0.1],
  ] as const) {
    addPart(sphereGeo, mats.hair, [x, y, z], [scale, scale, scale], curlyHair);
  }

  const longHair = new THREE.Group();
  head.add(longHair);
  addPart(sphereGeo, mats.hair, [-0.22, -0.05, 0.03], [0.12, 0.34, 0.14], longHair);
  addPart(sphereGeo, mats.hair, [0.22, -0.05, 0.03], [0.12, 0.34, 0.14], longHair);
  addPart(sphereGeo, mats.hair, [0, -0.18, 0.11], [0.24, 0.23, 0.16], longHair);

  const sweatDrop = addPart(sphereGeo, mats.sweat, [0.34, 0.18, 0.05], [0.035, 0.055, 0.035], head);

  const headsetGroup = new THREE.Group();
  head.add(headsetGroup);
  addPart(
    new THREE.TorusGeometry(0.315, 0.022, 8, 26, Math.PI),
    mats.headsetBand,
    [0, 0.01, 0.02],
    [1, 1.12, 1],
    headsetGroup
  );
  for (const side of [-1, 1] as const) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.07, 18), mats.headsetCup);
    cup.rotation.z = Math.PI / 2;
    cup.position.set(side * 0.305, -0.01, 0.02);
    cup.castShadow = !isMobile;
    headsetGroup.add(cup);
    addPart(
      new THREE.TorusGeometry(0.062, 0.012, 8, 18),
      mats.headsetBand,
      [side * 0.34, -0.01, 0.02],
      [1, 1, 1],
      headsetGroup
    );
  }
  addSegment(
    headsetGroup,
    new THREE.Vector3(-0.3, -0.09, 0),
    new THREE.Vector3(-0.19, -0.17, -0.2),
    0.012,
    mats.headsetBand
  );

  addPart(sphereGeo, mats.shirt, [-0.42, 0.43, 0], [0.22, 0.2, 0.22]);
  addPart(sphereGeo, mats.shirt, [0.42, 0.43, 0], [0.22, 0.2, 0.22]);
  addPart(new THREE.BoxGeometry(0.035, 0.42, 0.025), mats.shirtTrim, [0, -0.02, -0.365], [1, 1, 1]);

  const upperArmGeo = new THREE.CylinderGeometry(0.12, 0.095, 0.44, 14);
  upperArmGeo.translate(0, -0.22, 0);
  const forearmGeo = new THREE.CylinderGeometry(0.095, 0.075, 0.4, 14);
  forearmGeo.translate(0, -0.2, 0);

  const makeArm = (side: -1 | 1): ArmRig => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.43, 0.44, -0.015);
    root.add(shoulder);
    const upperArm = new THREE.Mesh(upperArmGeo, mats.shirt);
    upperArm.castShadow = !isMobile;
    shoulder.add(upperArm);
    addPart(sphereGeo, mats.shirt, [0, 0, 0], [0.145, 0.14, 0.15], shoulder);

    const elbow = new THREE.Group();
    elbow.position.y = -0.42;
    shoulder.add(elbow);
    const forearm = new THREE.Mesh(forearmGeo, mats.shirt);
    forearm.castShadow = !isMobile;
    elbow.add(forearm);
    addPart(sphereGeo, mats.skin, [0, -0.39, -0.025], [0.09, 0.065, 0.105], elbow);
    addPart(sphereGeo, mats.skin, [0, -0.37, 0.035], [0.08, 0.055, 0.075], elbow);
    return { shoulder, elbow };
  };

  const armL = makeArm(-1);
  const armR = makeArm(1);

  const makeLeg = (side: -1 | 1): LegRig => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.22, -0.58, 0);
    root.add(hip);
    addSegment(hip, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.62, 0.12), 0.14, mats.pants);
    const knee = new THREE.Group();
    knee.position.set(0, -0.62, 0.12);
    hip.add(knee);
    addSegment(knee, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.62, -0.08), 0.12, mats.pants);
    addPart(new THREE.BoxGeometry(0.34, 0.16, 0.5), mats.shoes, [0, -0.72, -0.18], [1, 1, 1], knee);
    addPart(new THREE.BoxGeometry(0.36, 0.055, 0.52), mats.shoeSole, [0, -0.82, -0.18], [1, 1, 1], knee);
    return { hip, knee };
  };

  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  addPart(new THREE.CylinderGeometry(0.62, 0.62, 0.14, 28), mats.chair, [0, -0.95, 0], [1, 1, 1]);
  addPart(new THREE.BoxGeometry(1.15, 1.7, 0.14), mats.chair, [0, 0.25, 0.62], [1, 1, 1]);
  addPart(new THREE.BoxGeometry(0.68, 0.34, 0.09), mats.chairTrim, [0, 1.02, 0.67], [1, 1, 1]);
  addPart(new THREE.CylinderGeometry(0.05, 0.05, 1, 12), mats.chair, [0, -1.45, 0], [1, 1, 1]);
  addPart(new THREE.CylinderGeometry(0.5, 0.5, 0.05, 24), mats.chair, [0, -1.92, 0], [1, 1, 1]);

  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.14, 1.8), mats.desk);
  deskTop.position.set(0, -2.35, 4.05);
  deskTop.receiveShadow = !isMobile;
  deskTop.castShadow = !isMobile;
  scene.add(deskTop);
  const deskEdge = new THREE.Mesh(new THREE.BoxGeometry(4.72, 0.08, 0.08), mats.deskEdge);
  deskEdge.position.set(0, -2.25, 3.18);
  scene.add(deskEdge);
  for (const x of [-1.9, 1.9]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.45, 0.16), mats.deskEdge);
    leg.position.set(x, -3.08, 4.05);
    leg.castShadow = !isMobile;
    scene.add(leg);
  }

  const monitorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.05, 0.14), mats.monitorFrame);
  monitorFrame.position.set(0, -1.3, 3.55);
  monitorFrame.castShadow = !isMobile;
  scene.add(monitorFrame);
  const monitorScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.48, 0.83), mats.screen);
  monitorScreen.position.set(0, -1.3, 3.631);
  scene.add(monitorScreen);
  const monitorStand = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.5, 0.16), mats.monitorFrame);
  monitorStand.position.set(0, -1.9, 3.55);
  scene.add(monitorStand);

  const keyboard = addPart(new THREE.BoxGeometry(1.2, 0.035, 0.38), mats.keyboard, [0, -2.25, 3.55], [1, 1, 1]);
  keyboard.rotation.x = -0.03;
  for (let row = 0; row < 2; row++) {
    for (let key = 0; key < 7; key++) {
      addPart(
        new THREE.BoxGeometry(0.075, 0.012, 0.075),
        mats.key,
        [-0.39 + key * 0.13, -2.215, 3.43 + row * 0.1],
        [1, 1, 1]
      );
    }
  }
  addPart(new THREE.BoxGeometry(0.22, 0.05, 0.28), mats.keyboard, [0.75, -2.22, 3.57], [1, 1, 1]);

  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.29, 0.08, 24), mats.lamp);
  lampBase.position.set(-1.55, -2.22, 3.65);
  scene.add(lampBase);
  addSegment(scene, new THREE.Vector3(-1.55, -2.15, 3.65), new THREE.Vector3(-1.55, -1.35, 3.65), 0.055, mats.lamp);
  addSegment(scene, new THREE.Vector3(-1.55, -1.35, 3.65), new THREE.Vector3(-1.15, -1.05, 3.65), 0.045, mats.lamp);
  const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.23, 0.32, 24, 1, true), mats.lamp);
  lampShade.position.set(-1.1, -1.02, 3.65);
  lampShade.rotation.z = Math.PI;
  scene.add(lampShade);
  const lampLight = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), mats.lampGlow);
  lampLight.position.set(-1.1, -1.15, 3.65);
  scene.add(lampLight);

  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.32, 20), mats.mug);
  mug.position.set(1.35, -2.1, 3.72);
  mug.castShadow = !isMobile;
  scene.add(mug);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.035, 10, 18), mats.mug);
  handle.position.set(1.51, -2.1, 3.72);
  handle.rotation.y = Math.PI / 2;
  scene.add(handle);

  const laptopBase = addPart(
    new THREE.BoxGeometry(0.88, 0.035, 0.58),
    mats.laptop,
    [1.28, -2.27, 3.58],
    [1, 1, 1],
    scene
  );
  laptopBase.receiveShadow = !isMobile;
  const laptopLid = addPart(
    new THREE.BoxGeometry(0.88, 0.56, 0.03),
    mats.laptop,
    [1.28, -2.0, 3.86],
    [1, 1, 1],
    scene
  );
  laptopLid.rotation.x = -0.2;
  laptopLid.castShadow = !isMobile;

  const deskGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 0.05),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.6 })
  );
  deskGlow.position.set(0, -2.44, 3.19);
  scene.add(deskGlow);
  const underDeskLight = new THREE.PointLight(0x38bdf8, 1.1, 6);
  underDeskLight.position.set(0, -3, 3.4);
  scene.add(underDeskLight);

  let armPose = 0.42;
  let customization = resolveCustomization();

  const setCustomization = (options: Partial<PlayerCustomization>): void => {
    customization = resolveCustomization(options);
    mats.shirt.color.setHex(OUTFIT_COLORS[customization.outfit]);
    mats.hair.color.setHex(HAIR_COLORS[customization.hairColor]);
    mats.hairLight.color.setHex(HAIR_LIGHT_COLORS[customization.hairColor]);
    mats.skin.color.setHex(SKIN_COLORS[customization.skinTone]);
    headsetGroup.visible = customization.headset === 'on';
    capGroup.visible = customization.hairStyle === 'cap';
    shortHair.visible = customization.hairStyle === 'short';
    curlyHair.visible = customization.hairStyle === 'curly';
    longHair.visible = customization.hairStyle === 'long';
  };

  setCustomization(customization);

  return {
    setCustomization,
    update(timeSec: number, mood: PlayerMood): void {
      const busy = mood === 'busy';
      const win = mood === 'win';
      const down = mood === 'down';

      const targetArm = win ? -2.25 : busy ? 0.58 : 0.42;
      const speed = busy ? 15 : down ? 9 : 3.2;
      const amp = busy ? 0.12 : down ? 0.06 : 0.035;

      armPose += (targetArm - armPose) * 0.07;
      armL.shoulder.rotation.x =
        armPose + (win ? Math.sin(timeSec * 5) * 0.08 : Math.sin(timeSec * speed) * amp);
      armR.shoulder.rotation.x =
        armPose + (win ? Math.sin(timeSec * 5 + 1) * 0.08 : Math.sin(timeSec * speed + Math.PI) * amp);
      armL.elbow.rotation.x = busy ? 0.14 + Math.sin(timeSec * 15) * 0.07 : 0.08;
      armR.elbow.rotation.x = busy ? 0.14 + Math.sin(timeSec * 15 + Math.PI) * 0.07 : 0.08;

      head.rotation.x += ((down ? 0.55 : 0) - head.rotation.x) * 0.08;
      head.rotation.y = Math.PI + Math.sin(timeSec * 0.45) * 0.06;
      torso.scale.y = 0.72 + Math.sin(timeSec * 1.7) * 0.01;
      legL.hip.rotation.x = busy ? 0.03 + Math.sin(timeSec * 2.2) * 0.015 : 0;
      legR.hip.rotation.x = busy ? 0.03 + Math.sin(timeSec * 2.2 + Math.PI) * 0.015 : 0;

      if (busy || down) {
        const dropPhase = (timeSec * 1.4) % 1;
        sweatDrop.position.y = 0.2 - dropPhase * 0.22;
        mats.sweat.opacity = Math.sin(dropPhase * Math.PI) * 0.85;
      } else {
        mats.sweat.opacity = 0;
      }
    },
  };
}

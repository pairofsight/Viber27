import * as THREE from 'three';

export type PlayerMood = 'idle' | 'busy' | 'win' | 'down';

export interface PlayerRig {
  update: (timeSec: number, mood: PlayerMood) => void;
}

interface ArmRig {
  shoulder: THREE.Group;
  elbow: THREE.Group;
}

export function createPlayer(scene: THREE.Scene, isMobile: boolean): PlayerRig {
  const mats = {
    hoodie: new THREE.MeshStandardMaterial({
      color: 0x4a6978,
      roughness: 0.84,
      emissive: 0x10232b,
      emissiveIntensity: 0.28,
    }),
    hoodieTrim: new THREE.MeshStandardMaterial({ color: 0x2d6875, roughness: 0.72 }),
    skin: new THREE.MeshStandardMaterial({
      color: 0xc38a68,
      roughness: 0.62,
      emissive: 0x241209,
      emissiveIntensity: 0.2,
    }),
    hair: new THREE.MeshStandardMaterial({ color: 0x302320, roughness: 0.9 }),
    hairLight: new THREE.MeshStandardMaterial({ color: 0x50382f, roughness: 0.88 }),
    phones: new THREE.MeshStandardMaterial({ color: 0x879baa, roughness: 0.38, metalness: 0.55 }),
    phonePad: new THREE.MeshStandardMaterial({ color: 0x26313b, roughness: 0.68 }),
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
      new THREE.CylinderGeometry(radius * 0.72, radius, direction.length(), 8),
      material
    );
    mesh.position.copy(start).add(end).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    mesh.castShadow = !isMobile;
    parent.add(mesh);
    return mesh;
  };

  const torso = addPart(sphereGeo, mats.hoodie, [0, 0, 0], [0.58, 0.72, isMobile ? 0.38 : 0.42]);
  addPart(sphereGeo, mats.hoodie, [0, 0.56, 0.16], [0.38, 0.34, 0.26]);
  addPart(new THREE.CylinderGeometry(0.1, 0.12, 0.38, 16), mats.skin, [0, 0.8, 0], [1, 1, 1]);
  addPart(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 16), mats.hoodieTrim, [0, 0.78, 0], [1, 1, 1]);

  const head = new THREE.Group();
  head.position.set(0, 1.25, 0);
  root.add(head);

  addPart(sphereGeo, mats.skin, [0, 0, 0], [0.265, 0.33, 0.265], head);
  addPart(sphereGeo, mats.skin, [-0.26, -0.02, 0], [0.055, 0.08, 0.055], head);
  addPart(sphereGeo, mats.skin, [0.26, -0.02, 0], [0.055, 0.08, 0.055], head);
  addPart(
    new THREE.SphereGeometry(1, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.48),
    mats.hair,
    [0, 0.045, 0.005],
    [0.29, 0.33, 0.29],
    head
  );
  addPart(sphereGeo, mats.hair, [0, -0.17, 0.075], [0.235, 0.16, 0.22], head);
  addPart(sphereGeo, mats.hairLight, [-0.18, -0.04, 0.035], [0.09, 0.17, 0.12], head);
  addPart(sphereGeo, mats.hair, [0.18, -0.04, 0.035], [0.09, 0.17, 0.12], head);
  addPart(sphereGeo, mats.hairLight, [-0.11, 0.22, -0.08], [0.08, 0.1, 0.14], head);
  addPart(sphereGeo, mats.skin, [0, -0.045, -0.22], [0.21, 0.24, 0.1], head);

  for (const side of [-1, 1] as const) {
    addPart(sphereGeo, mats.eye, [side * 0.095, 0.015, -0.322], [0.025, 0.018, 0.012], head);
    addPart(sphereGeo, mats.hair, [side * 0.095, 0.052, -0.319], [0.035, 0.012, 0.012], head);
    const padBracket = addPart(
      new THREE.BoxGeometry(0.035, 0.17, 0.055),
      mats.phones,
      [side * 0.29, 0.045, 0.015],
      [1, 1, 1],
      head
    );
    padBracket.rotation.z = side * -0.16;
    const earCup = addPart(
      new THREE.CylinderGeometry(0.105, 0.105, 0.1, 20),
      mats.phones,
      [side * 0.31, -0.055, 0.035],
      [1, 1, 1],
      head
    );
    earCup.rotation.z = Math.PI / 2;
    const pad = addPart(
      new THREE.CylinderGeometry(0.082, 0.082, 0.12, 20),
      mats.phonePad,
      [side * 0.32, -0.055, 0.04],
      [1, 1, 1],
      head
    );
    pad.rotation.z = Math.PI / 2;
  }

  addPart(sphereGeo, mats.skin, [0, -0.045, -0.33], [0.052, 0.062, 0.08], head);
  addPart(new THREE.BoxGeometry(0.075, 0.012, 0.012), mats.eye, [0, -0.15, -0.32], [1, 1, 1], head);
  addPart(new THREE.TorusGeometry(0.31, 0.032, 10, 36, Math.PI), mats.phones, [0, 0.055, 0.015], [1, 1, 1], head);
  addSegment(
    head,
    new THREE.Vector3(-0.31, -0.04, 0.02),
    new THREE.Vector3(-0.27, -0.19, -0.12),
    0.014,
    mats.phones
  );
  addPart(sphereGeo, mats.phonePad, [-0.27, -0.19, -0.12], [0.025, 0.025, 0.025], head);

  const sweatDrop = addPart(sphereGeo, mats.sweat, [0.34, 0.18, 0.05], [0.035, 0.055, 0.035], head);

  addPart(sphereGeo, mats.hoodie, [-0.42, 0.43, 0], [0.22, 0.2, 0.22]);
  addPart(sphereGeo, mats.hoodie, [0.42, 0.43, 0], [0.22, 0.2, 0.22]);
  addPart(
    new THREE.BoxGeometry(0.035, 0.42, 0.025),
    mats.hoodieTrim,
    [0, -0.02, -0.365],
    [1, 1, 1]
  );

  const upperArmGeo = new THREE.CylinderGeometry(0.12, 0.095, 0.44, 14);
  upperArmGeo.translate(0, -0.22, 0);
  const forearmGeo = new THREE.CylinderGeometry(0.095, 0.075, 0.4, 14);
  forearmGeo.translate(0, -0.2, 0);

  const makeArm = (side: -1 | 1): ArmRig => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.43, 0.44, -0.015);
    root.add(shoulder);
    const upperArm = new THREE.Mesh(upperArmGeo, mats.hoodie);
    upperArm.castShadow = !isMobile;
    shoulder.add(upperArm);
    addPart(sphereGeo, mats.hoodie, [0, 0, 0], [0.145, 0.14, 0.15], shoulder);

    const elbow = new THREE.Group();
    elbow.position.y = -0.42;
    shoulder.add(elbow);
    const forearm = new THREE.Mesh(forearmGeo, mats.hoodie);
    forearm.castShadow = !isMobile;
    elbow.add(forearm);
    addPart(sphereGeo, mats.skin, [0, -0.39, -0.025], [0.09, 0.065, 0.105], elbow);
    addPart(sphereGeo, mats.skin, [0, -0.37, 0.035], [0.08, 0.055, 0.075], elbow);
    return { shoulder, elbow };
  };

  const armL = makeArm(-1);
  const armR = makeArm(1);

  addPart(new THREE.CylinderGeometry(0.62, 0.62, 0.14, 28), mats.chair, [0, -0.95, 0], [1, 1, 1]);
  addPart(new THREE.BoxGeometry(1.15, 1.7, 0.14), mats.chair, [0, 0.25, 0.62], [1, 1, 1]);
  addPart(new THREE.BoxGeometry(0.68, 0.34, 0.09), mats.chairTrim, [0, 1.02, 0.67], [1, 1, 1]);
  addPart(new THREE.CylinderGeometry(0.05, 0.05, 1, 12), mats.chair, [0, -1.45, 0], [1, 1, 1]);
  addPart(new THREE.CylinderGeometry(0.5, 0.5, 0.05, 24), mats.chair, [0, -1.92, 0], [1, 1, 1]);

  const desk = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.12, 1.5),
    new THREE.MeshStandardMaterial({ color: 0x1a242e, roughness: 0.58, metalness: 0.16 })
  );
  desk.position.set(0, -2.4, 4.1);
  desk.receiveShadow = !isMobile;
  desk.castShadow = !isMobile;
  scene.add(desk);

  addPart(
    new THREE.BoxGeometry(1, 0.03, 0.34),
    mats.keyboard,
    [0, -0.32, -0.28],
    [1, 1, 1]
  );
  for (let row = 0; row < 2; row++) {
    for (let key = 0; key < 7; key++) {
      addPart(
        new THREE.BoxGeometry(0.075, 0.012, 0.075),
        mats.key,
        [-0.39 + key * 0.13, -0.296, -0.37 + row * 0.1],
        [1, 1, 1]
      );
    }
  }

  let armPose = 0.42;

  return {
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

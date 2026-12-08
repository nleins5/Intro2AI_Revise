export function addCyberGrid(THREE, group, size = 40, divisions = 40) {
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshStandardMaterial({
      color: '#0c111a',
      roughness: 0.85,
      metalness: 0.15,
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const grid = new THREE.GridHelper(size, divisions, '#24344d', '#162030');
  grid.position.y = 0.01;
  group.add(grid);
  return floor;
}

export function build3DCar(THREE, { bodyColor = '#76b900', isTaxi = false } = {}) {
  const car = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    roughness: 0.3,
    metalness: 0.55,
  });
  const cabinMat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    roughness: 0.15,
    metalness: 0.8,
  });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.55, 3.6), bodyMat);
  chassis.position.y = 0.52;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  car.add(chassis);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.48, 1.85), cabinMat);
  cabin.position.set(0, 1.0, 0.15);
  cabin.castShadow = true;
  car.add(cabin);

  if (isTaxi) {
    // Taxi roof sign + LiDAR spinning puck!
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.18, 0.24),
      new THREE.MeshStandardMaterial({
        color: '#facc15',
        emissive: '#f59e0b',
        emissiveIntensity: 0.8,
      })
    );
    sign.position.set(0, 1.33, 0.35);
    car.add(sign);

    const lidar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.2, 0.16, 16),
      new THREE.MeshStandardMaterial({
        color: '#22d3ee',
        emissive: '#22d3ee',
        emissiveIntensity: 0.9,
      })
    );
    lidar.position.set(0, 1.33, -0.2);
    car.add(lidar);
    car.userData.lidar = lidar;

    // Cockpit interior steering wheel (visible when camera sits inside cockpit!)
    const wheelRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.21, 0.032, 10, 24),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4 })
    );
    const wheelHub = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.04, 0.04),
      new THREE.MeshStandardMaterial({ color: '#76b900', emissive: '#76b900', emissiveIntensity: 0.5 })
    );
    const steeringGroup = new THREE.Group();
    steeringGroup.add(wheelRing);
    steeringGroup.add(wheelHub);
    steeringGroup.position.set(-0.36, 0.88, -0.52);
    steeringGroup.rotation.x = -0.35;
    car.add(steeringGroup);
    car.userData.steering = steeringGroup;

    // Dashboard bar
    const dash = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.22, 0.32),
      new THREE.MeshStandardMaterial({ color: '#0b0f17' })
    );
    dash.position.set(0, 0.78, -0.72);
    car.add(dash);
  }

  // Headlights (-Z forward)
  const headMat = new THREE.MeshStandardMaterial({
    color: '#fef08a',
    emissive: '#fef08a',
    emissiveIntensity: 1.2,
  });
  for (const sx of [-0.6, 0.6]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.06), headMat);
    hl.position.set(sx, 0.55, -1.81);
    car.add(hl);
  }

  // Wheels
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.7 });
  for (const [wx, wz] of [
    [-0.88, -1.15],
    [0.88, -1.15],
    [-0.88, 1.15],
    [0.88, 1.15],
  ]) {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.position.set(wx, 0.32, wz);
    car.add(w);
  }

  return car;
}

export function build3DTruck(THREE) {
  const truck = new THREE.Group();
  const cargo = new THREE.Mesh(
    new THREE.BoxGeometry(2.35, 2.35, 5.2),
    new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.6, metalness: 0.25 })
  );
  cargo.position.set(0, 1.55, 0.4);
  cargo.castShadow = true;
  cargo.receiveShadow = true;
  truck.add(cargo);

  const cab = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 1.65, 1.6),
    new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.4 })
  );
  cab.position.set(0, 1.2, -3.05);
  cab.castShadow = true;
  truck.add(cab);

  const brakeMat = new THREE.MeshStandardMaterial({
    color: '#7f1d1d',
    emissive: '#ef4444',
    emissiveIntensity: 0.2,
  });
  for (const sx of [-0.85, 0.85]) {
    const bl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.08), brakeMat);
    bl.position.set(sx, 0.72, 3.02);
    truck.add(bl);
  }
  truck.userData.brakeMat = brakeMat;
  truck.userData.cargoMat = cargo.material;

  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.28, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelMat = new THREE.MeshStandardMaterial({ color: '#0f172a' });
  for (const [wx, wz] of [
    [-1.15, -3.0],
    [1.15, -3.0],
    [-1.15, 1.8],
    [1.15, 1.8],
  ]) {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.position.set(wx, 0.42, wz);
    truck.add(w);
  }
  return truck;
}

export function build3DMotorbike(THREE, { ghost = false } = {}) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: ghost ? '#a78bfa' : '#fb7185',
    emissive: ghost ? '#8b5cf6' : '#f43f5e',
    emissiveIntensity: ghost ? 0.85 : 0.45,
    transparent: ghost,
    opacity: ghost ? 0.42 : 1,
    wireframe: ghost,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.75, 1.65), mat);
  body.position.y = 0.55;
  body.castShadow = !ghost;
  g.add(body);

  const rider = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 14), mat);
  rider.position.set(0, 1.2, 0.05);
  g.add(rider);
  return g;
}

export function build3DVacuumBot(THREE, color = '#76b900') {
  const bot = new THREE.Group();
  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(1.05, 1.12, 0.42, 32),
    new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.3, metalness: 0.6 })
  );
  disc.position.y = 0.24;
  disc.castShadow = true;
  bot.add(disc);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.85, 0.07, 12, 32),
    new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.9,
    })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.46;
  bot.add(ring);
  bot.userData.ringMat = ring.material;

  const sensorDome = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.28, 0.2, 20),
    new THREE.MeshStandardMaterial({
      color: '#22d3ee',
      emissive: '#22d3ee',
      emissiveIntensity: 0.8,
    })
  );
  sensorDome.position.set(0, 0.54, -0.35);
  bot.add(sensorDome);
  bot.userData.dome = sensorDome;

  return bot;
}

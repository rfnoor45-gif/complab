// bundled once into three-addons.min.js (already built and committed); needs the npm package «three» only to rebuild it
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import * as BGU from 'three/examples/jsm/utils/BufferGeometryUtils.js';
Object.assign(globalThis.THREE, { GLTFLoader, GLTFExporter, RoomEnvironment, RoundedBoxGeometry, BufferGeometryUtils: BGU });

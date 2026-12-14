import * as faceapi from "face-api.js";

const MODEL_URL = "/models";
let modelosCargados = false;

async function asegurarModelos() {
  if (modelosCargados) return;
  await Promise.all([
    faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
    faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
    faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
  ]);
  modelosCargados = true;
}

/**
 * Recibe un File (imagen del input) y devuelve un string JSON con los 128 valores del descriptor,
 * o null si no se detectó un rostro.
 */
export async function extraerDescriptorDesdeArchivo(file) {
  if (!file) return null;

  await asegurarModelos();

  const img = await new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const imagen = new Image();
    imagen.onload = () => {
      URL.revokeObjectURL(url);
      resolve(imagen);
    };
    imagen.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    imagen.src = url;
  });

  const deteccion = await faceapi
    .detectSingleFace(img, new faceapi.TinyFaceDetectorOptions())
    .withFaceLandmarks()
    .withFaceDescriptor();

  if (!deteccion || !deteccion.descriptor) {
    return null;
  }

  return JSON.stringify(Array.from(deteccion.descriptor));
}

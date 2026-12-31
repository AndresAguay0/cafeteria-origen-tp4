import type { RequestHandler } from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

import config from '../config';

/** Valida la imagen y la guarda con un nombre generado en el directorio de subidas. */
export const guardarImagen: RequestHandler = (req, res, next) => {
  try {
    const { nombre, contenidoBase64 } = req.body || {};

    if (
      typeof nombre !== 'string' ||
      typeof contenidoBase64 !== 'string' ||
      !nombre ||
      !contenidoBase64
    ) {
      return res.status(400).json({ error: 'Falta el archivo.' });
    }

    const extension = path.extname(nombre).toLowerCase();
    const extensionesPermitidas = ['.png', '.jpg', '.jpeg', '.webp'];

    if (!extensionesPermitidas.includes(extension)) {
      return res.status(400).json({
        error: 'Formato de archivo no permitido.',
      });
    }

    if (
      !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(contenidoBase64)
    ) {
      return res.status(400).json({
        error: 'El contenido del archivo no es válido.',
      });
    }

    const MAX_FILE_BYTES = 700 * 1024;
    const buffer = Buffer.from(contenidoBase64, 'base64');

    if (buffer.length === 0 || buffer.length > MAX_FILE_BYTES) {
      return res.status(400).json({
        error: 'El archivo supera el tamaño permitido o está vacío.',
      });
    }

    const esPng =
      buffer.length >= 8 &&
      buffer.subarray(0, 8).equals(
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
      );

    const esJpeg =
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff;

    const esWebp =
      buffer.length >= 12 &&
      buffer.toString('ascii', 0, 4) === 'RIFF' &&
      buffer.toString('ascii', 8, 12) === 'WEBP';

    let extensionReal: string;

    if (esPng) {
      extensionReal = '.png';
    } else if (esJpeg) {
      extensionReal = '.jpg';
    } else if (esWebp) {
      extensionReal = '.webp';
    } else {
      return res.status(400).json({
        error: 'El contenido no corresponde a una imagen permitida.',
      });
    }

    if (
      extension !== extensionReal &&
      !(extension === '.jpeg' && extensionReal === '.jpg')
    ) {
      return res.status(400).json({
        error: 'La extensión no coincide con el contenido.',
      });
    }

    fs.mkdirSync(config.uploadsDir, { recursive: true });

    const nombreSeguro =
      crypto.randomBytes(16).toString('hex') + extensionReal;

    const destino = path.join(config.uploadsDir, nombreSeguro);

    fs.writeFileSync(destino, buffer, { flag: 'wx' });

    res.status(201).json({
      mensaje: 'Archivo subido.',
      url: `/uploads/${nombreSeguro}`,
      bytes: buffer.length,
    });
  } catch (err) {
    next(err);
  }
};

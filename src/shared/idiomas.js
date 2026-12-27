// Los textos se escriben en español en el código y aquí está su versión en inglés.
// La prueba test/idiomas.test.js falla si a algún texto le falta traducción.
(function (global) {
  const EN = {
    // Dispositivos
    'Dispositivos': 'Devices', 'Nada conectado todavía.': 'Nothing connected yet.', 'Abrir una carpeta': 'Open a folder', 'Importaciones': 'Imports', 'Ajustes': 'Settings',
    'No disponible': 'Unavailable', 'tarjetas': 'cards', 'unidades': 'drives', 'Unidad {0}': 'Drive {0}', 'Conexión directa': 'Direct connection',
    'Quitar de la lista': 'Remove from list', 'Quitar {0} de la lista': 'Remove {0} from list', 'Extraer de forma segura': 'Eject safely', 'Extraer {0}': 'Eject {0}', 'Extraer': 'Eject',
    'Extrayendo {0}…': 'Ejecting {0}…', 'Espera a que termine la importación.': 'Wait for the import to finish.',
    'No hay nada copiándose. Ya puedes apagar la cámara y desconectarla.': 'Nothing is being copied. You can turn off the camera and unplug it.',
    'Listo. Ya puedes apagar y desconectar {0}.': 'Done. You can now turn off and unplug {0}.', 'Listo. Ya puedes desconectar {0}.': 'Done. You can now unplug {0}.',
    'Windows aún está usando {0}. Cierra las ventanas y programas que lo tengan abierto e inténtalo otra vez.': 'Windows is still using {0}. Close any window or program that has it open and try again.',
    'Cámara': 'Camera', 'Memoria USB': 'USB drive', 'Disco externo': 'External drive',
    // Centro
    'Videos': 'Videos', 'Fotos': 'Photos', 'Fotos y videos': 'Photos and videos', 'Sin fotos ni videos': 'No photos or videos', 'RAW': 'RAW', 'Video': 'Video', 'Todo': 'All',
    'El zorro de SyncCam': 'The SyncCam fox', 'Conecta tu cámara': 'Connect your camera',
    'También sirve una SSD, un pendrive o una tarjeta en el lector. SyncCam los reconoce solos y te muestra lo que tienen.': 'An SSD, a USB stick or a card in a reader works too. SyncCam recognizes them on its own and shows you what is inside.',
    'Leer de nuevo': 'Read again', 'Cambiar nombre': 'Rename', 'Nombre del dispositivo': 'Device name',
    'Esta carpeta no está disponible': 'This folder is not available', 'Conecta el disco donde está o quítala de la lista.': 'Connect the drive it lives on, or remove it from the list.',
    'No se pudo leer': 'Could not read the device', 'Leyendo archivos': 'Reading files', '{0} encontrados': '{0} found', 'Buscando fotos y videos…': 'Looking for photos and videos…',
    'No hay fotos ni videos aquí': 'No photos or videos here', 'Si la cámara tiene archivos, revisa que esté en modo Almacenamiento masivo o MTP.': 'If the camera has files, check that its USB mode is Mass Storage or MTP.',
    'archivo': 'file', 'archivos': 'files', 'Tarjetas de memoria': 'Memory cards', 'Todas juntas': 'All together', 'Tarjeta usada para {0}': 'Card used for {0}',
    'Tipo de archivo': 'File type', 'Solo sin importar': 'Only not imported', 'Tamaño de las miniaturas': 'Thumbnail size', 'seleccionado': 'selected', 'seleccionados': 'selected', 'Seleccionar todo': 'Select all',
    'Ya importaste todo lo de esta vista.': 'You already imported everything in this view.', 'Seleccionar {0}': 'Select {0}', 'Ver {0}': 'View {0}', 'Importado': 'Imported', 'Hoy': 'Today', 'Ayer': 'Yesterday',
    // Destino
    'Destino': 'Destination', 'Copiar al PC': 'Copy to PC', 'Unidad': 'Drive', 'Disco local': 'Local disk', '{0} libres': '{0} free', 'Elige una unidad de destino.': 'Choose a destination drive.',
    'La unidad {0} no está conectada.': 'Drive {0} is not connected.', 'Faltan {0} libres en {1}': '{1} needs {0} more free space', 'Selecciona al menos un archivo.': 'Select at least one file.',
    'Elige la carpeta de destino': 'Choose the destination folder', 'Elegir otra carpeta': 'Choose another folder', 'Nombre de la carpeta': 'Folder name', 'Crear otro formato…': 'Create another format…',
    'Evento': 'Event', 'Ej.: Cumpleaños en la playa': 'E.g. Birthday at the beach', 'Fotos con RAW y JPG': 'Photos with RAW and JPG', 'Copiar los dos': 'Copy both', 'Copiar solo el RAW': 'Copy only the RAW', 'Copiar solo el JPG': 'Copy only the JPG',
    'Una carpeta por cada día de fotos': 'One folder per shooting day', 'Así va a quedar': 'How it will look', 'Importar solo al conectar este dispositivo': 'Import automatically when this device connects',
    'Importar {0} ({1})': 'Import {0} ({1})', 'Importar': 'Import', 'Tu unidad': 'Your drive', 'carpeta más': 'more folder', 'carpetas más': 'more folders', 'Y {0}, una por día.': 'And {0}, one per day.',
    // Importación
    'Copiando al PC': 'Copying to PC', 'Archivo': 'File', 'Copiado': 'Copied', 'Velocidad': 'Speed', 'Falta': 'Time left', 'No desconectes el dispositivo.': 'Do not unplug the device.', 'Cancelar': 'Cancel',
    'Preparando la copia': 'Preparing the copy', '{0} de {1}': '{0} of {1}', 'Calculando': 'Calculating',
    'Importación cancelada': 'Import cancelled', 'Terminó con problemas': 'Finished with problems', 'Tus archivos están listos': 'Your files are ready', 'Ya tenías todo copiado': 'You already had everything',
    'Lo que alcanzó a copiarse quedó guardado. Lo demás sigue en el dispositivo.': 'Files copied so far were kept. The rest are still on the device.',
    'Dispositivo extraído. Ya puedes desconectarlo.': 'Device ejected. You can unplug it now.', 'Windows no permitió extraer el dispositivo. Usa el botón Extraer antes de desconectarlo.': 'Windows did not allow the device to be ejected. Use the Eject button before unplugging it.',
    'Ya estaban': 'Already there', '{0} en {1}': '{0} in {1}', 'Verificación': 'Verification', 'Copias idénticas al original': 'Copies match the originals', 'Abrir carpeta': 'Open folder', 'Extraer dispositivo': 'Eject device', 'Volver': 'Back',
    // Visor
    'Vista del archivo': 'File viewer', 'Este formato de video no se reproduce aquí. Ábrelo con tu programa.': 'This video format does not play here. Open it with your own player.', 'No hay vista previa para este archivo. Ábrelo con tu programa.': 'No preview for this file. Open it with your own program.',
    'Fecha': 'Date', 'Tamaño': 'Size', 'Quitar de la selección': 'Deselect', 'Seleccionar': 'Select', 'Anterior': 'Previous', 'Siguiente': 'Next', 'Abrir con tu programa': 'Open with your program', 'Mostrar en su carpeta': 'Show in folder', 'Cerrar': 'Close',
    'Lente': 'Lens', 'Apertura': 'Aperture', 'Obturación': 'Shutter speed', 'ISO': 'ISO', 'Focal': 'Focal length', 'Dimensiones': 'Dimensions', 'Duración': 'Duration', 'Cuadros': 'Frame rate', '{0} por segundo': '{0} fps',
    // Historial
    'archivo copiado': 'file copied', 'archivos copiados': 'files copied', ', {0} ya estaban': ', {0} already there', ', {0} con problemas': ', {0} with problems', 'Cuando importes algo, aquí vas a encontrar cuándo fue y dónde quedó.': 'After you import something, you will find when it happened and where it went here.',
    // Ajustes
    'Cámara y fecha': 'Camera and date', 'Cámara y fecha, con guion bajo': 'Camera and date, with underscore', 'Cámara y fecha, en inglés': 'Camera and date, in English', 'Fecha y evento': 'Date and event', 'Modelo y fecha': 'Model and date', 'Dispositivo y fecha': 'Device and date', 'Carpeta por año': 'Folder per year', 'Carpetas por año y mes': 'Folders per year and month',
    'Sony de viaje': 'Travel Sony', 'Playa': 'Beach', 'Formato propio': 'Custom format', 'Tu formato, en uso': 'Your format, in use', 'O arma el tuyo': 'Or build your own', 'Año': 'Year', 'Mes': 'Month', 'Día': 'Day', 'Hora': 'Hour', 'Dispositivo': 'Device', 'Modelo': 'Model', 'Subcarpeta': 'Subfolder', 'Va a quedar como ': 'It will be named ',
    '{AAAA}': '{YYYY}', '{evento}': '{event}', '{dispositivo}': '{device}', '{modelo}': '{model}',
    'Dónde va cada cosa': 'Where things go', 'Fecha de la carpeta': 'Folder date', 'El día en que importas': 'The day you import', 'El día en que se tomó cada foto': 'The day each photo was taken', 'Nombre de los archivos': 'File names',
    'Ocultar los proxies de video': 'Hide video proxies', 'Son las copias livianas que algunas Sony guardan junto a cada clip.': 'The lightweight copies some Sony cameras save next to each clip.',
    'Seguridad': 'Safety', 'SyncCam nunca borra ni cambia nada en tu cámara, y nunca sobrescribe un archivo tuyo.': 'SyncCam never deletes or changes anything on your camera, and never overwrites a file of yours.',
    'Verificar cada copia': 'Verify every copy', 'Compara el contenido con el original antes de darla por buena.': 'Compares the content with the original before accepting it.', 'Segunda copia': 'Second copy', 'Guarda lo mismo en otro disco, por si uno falla.': 'Saves the same files to another drive, in case one fails.', 'Quitar': 'Remove', 'Elige dónde guardar la segunda copia': 'Choose where to save the second copy', 'Cambiar': 'Change', 'Elegir carpeta': 'Choose folder',
    'Al conectar y al terminar': 'When connecting and finishing', 'Cuando conectes un dispositivo': 'When you connect a device', 'Abrir SyncCam y mostrar los archivos': 'Open SyncCam and show the files', 'Solo avisarme': 'Just notify me', 'No hacer nada': 'Do nothing',
    'Iniciar con Windows': 'Start with Windows', 'Queda junto al reloj, atenta a tu cámara.': 'It stays next to the clock, watching for your camera.', 'Seguir atenta al cerrar la ventana': 'Keep watching after the window closes', 'Abrir la carpeta al terminar': 'Open the folder when finished', 'Extraer el dispositivo al terminar': 'Eject the device when finished',
    // Barra superior
    'Cambiar idioma a inglés': 'Switch language to Spanish', 'Salir de SyncCam': 'Quit SyncCam', '¿Salir de SyncCam?': 'Quit SyncCam?', 'No reconocerá tu cámara hasta que la abras otra vez.': 'It will not recognize your camera until you open it again.', 'Hay una importación en curso y se va a cancelar. Lo que ya se copió queda guardado.': 'An import is running and will be cancelled. Files already copied are kept.', 'Salir': 'Quit', 'Cambiando idioma': 'Changing language',
    // Proceso principal
    'SyncCam sigue atenta': 'SyncCam is still watching', 'Está junto al reloj. Te avisará cuando conectes una cámara o un disco.': 'It is next to the clock. It will tell you when you connect a camera or a drive.', 'El dispositivo ya no está conectado.': 'The device is no longer connected.', 'Ya hay una importación en curso.': 'An import is already running.', 'Elige primero la unidad de destino.': 'Choose the destination drive first.', 'La segunda copia debe ir a una carpeta distinta del destino.': 'The second copy must go to a different folder than the destination.',
    'La importación terminó con problemas': 'The import finished with problems', 'Importación lista': 'Import finished', '{0} archivos copiados desde {1}.': '{0} files copied from {1}.', '{0}: dispositivo conectado': '{0} connected', 'Importando {0} archivos nuevos.': 'Importing {0} new files.', 'No se pudo importar solo': 'Automatic import failed', 'Haz clic para ver los archivos.': 'Click to see the files.', 'Archivo desconocido.': 'Unknown file.', 'Elige una carpeta o disco con fotos': 'Choose a folder or drive with photos', 'No hay un programa instalado para abrir este archivo.': 'No installed program can open this file.', 'La carpeta ya no está en su lugar o su disco no está conectado.': 'The folder was moved or its drive is not connected.', 'Abrir SyncCam': 'Open SyncCam',
    'La cámara no entregó el archivo. Revisa que siga encendida y conectada.': 'The camera did not deliver the file. Check that it is still on and connected.', 'El dispositivo no tiene una tarjeta que se pueda leer.': 'The device has no readable card.', 'La copia quedó incompleta.': 'The copy was incomplete.', 'La copia no coincide con el original.': 'The copy does not match the original.', 'No queda espacio en el destino.': 'The destination is full.', 'Windows no permite escribir en esa carpeta.': 'Windows does not allow writing to that folder.', 'El archivo ya no está en el dispositivo.': 'The file is no longer on the device.', 'No se puede usar {0}. Revisa que el disco esté conectado.': 'Cannot use {0}. Check that the drive is connected.', 'No hay espacio suficiente en {0}. Libera espacio o elige otro destino.': 'Not enough space on {0}. Free up space or choose another destination.', 'Importación detenida': 'Import stopped', 'El dispositivo se desconectó. Conéctalo otra vez para copiar lo que falta.': 'The device was disconnected. Connect it again to copy the rest.',
  };
  let idioma = 'en';
  function t(clave, ...v) {
    const texto = idioma === 'en' ? EN[clave] ?? clave : clave;
    return v.length ? texto.replace(/\{(\d)\}/g, (_, i) => v[i]) : texto;
  }
  const api = { EN, t, usar: (i) => { idioma = i === 'es' ? 'es' : 'en'; }, actual: () => idioma, region: () => (idioma === 'es' ? 'es-CL' : 'en-US') };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.Idiomas = api;
})(typeof window !== 'undefined' ? window : globalThis);

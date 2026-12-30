const MAX_SOURCE_IMAGE_SIZE = 8 * 1024 * 1024;
const MAX_IMAGE_DIMENSION = 1400;

export function readProductImage(file) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error('ابتدا یک تصویر انتخاب کنید.'));
    if (!file.type.startsWith('image/')) return reject(new Error('فقط فایل تصویری مجاز است.'));
    if (file.size > MAX_SOURCE_IMAGE_SIZE) return reject(new Error('حجم تصویر اصلی باید کمتر از ۸ مگابایت باشد.'));
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('خواندن تصویر انجام نشد.'));
    reader.onload = () => {
      const source = reader.result;
      const image = new Image();
      image.onerror = () => reject(new Error('تصویر انتخاب‌شده قابل نمایش نیست.'));
      image.onload = () => {
        const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(image.naturalWidth || 1, image.naturalHeight || 1));
        if (file.size <= 300 * 1024 && scale === 1) {
          return resolve({ dataUrl: source, name: file.name, type: file.type, size: file.size });
        }
        try {
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round((image.naturalWidth || 1) * scale));
          canvas.height = Math.max(1, Math.round((image.naturalHeight || 1) * scale));
          const context = canvas.getContext('2d');
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
          const dataUrl = canvas.toDataURL(type, 0.84);
          resolve({
            dataUrl,
            name: type === 'image/png' ? file.name : file.name.replace(/\.[^.]+$/, '.jpg'),
            type,
            size: Math.round(dataUrl.length * 0.75),
          });
        } catch {
          reject(new Error('پردازش تصویر انجام نشد؛ لطفاً تصویر دیگری انتخاب کنید.'));
        }
      };
      image.src = source;
    };
    reader.readAsDataURL(file);
  });
}

export function colorFromImageClick(image, event) {
  const rect = image.getBoundingClientRect();
  const x = Math.max(0, Math.min(rect.width - 1, event.clientX - rect.left));
  const y = Math.max(0, Math.min(rect.height - 1, event.clientY - rect.top));
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(image, 0, 0);
  const scaleX = image.naturalWidth / rect.width;
  const scaleY = image.naturalHeight / rect.height;
  const pixel = context.getImageData(Math.floor(x * scaleX), Math.floor(y * scaleY), 1, 1).data;
  if (pixel[3] < 32) return null;
  return `#${[pixel[0], pixel[1], pixel[2]].map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}

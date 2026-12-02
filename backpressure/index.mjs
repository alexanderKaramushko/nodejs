import { createServer } from 'node:http';
import { once } from 'node:events';

// curl --limit-rate 1M ограничивает скорость чтения
// данных клиентом
//
// TCP Receive Buffer получателя может заполниться,
// что приведёт к уменьшению rwnd
//
// TCP Flow Control ограничит отправку новых данных
// в сеть, вследствие чего TCP Send Buffer
// отправителя будет медленнее освобождаться
//
// Node.js продолжает генерировать данные через
// res.write(), игнорируя backpressure
//
// В результате данные накапливаются в Writable Buffer
// приложения, увеличивая потребление памяти на серваке (/unsafe)
//
// В результате данные ожидаются очистки(drain) Writable Buffer
// приложения, НЕ увеличивая потребление памяти на серваке (/safe)
const server = createServer(async (req, res) => {
  if (req.url.includes('/unsafe')) {
    console.log('Размер очереди записи ДО:', res.writableLength);
    console.log('Потребление памяти ДО:', process.memoryUsage());

    // 64 mib
    const totalSize = 64 * 1024 * 1024
    // 64 kib
    const chunkSize = 64 * 1024;

    for (let offset = 0; offset < totalSize; offset += chunkSize) {
      const chunkBuffer = Buffer.alloc(chunkSize, 1);
      
      res.write(chunkBuffer);
     
    }

    console.log('Размер очереди записи ПОСЛЕ:', res.writableLength);
    console.log('Потребление памяти ПОСЛЕ:', process.memoryUsage());
  }

  if (req.url.includes('/safe')) {
    console.log('Размер очереди записи ДО:', res.writableLength);
    console.log('Потребление памяти ДО:', process.memoryUsage());

    // 64 mib
    const totalSize = 64 * 1024 * 1024
    // 64 kib
    const chunkSize = 64 * 1024;

    let maxWritableLength = 0;

    for (let offset = 0; offset < totalSize; offset += chunkSize) {
      const chunkBuffer = Buffer.alloc(chunkSize, 1);
      const canContinue = res.write(chunkBuffer);

      maxWritableLength = Math.max(
        maxWritableLength,
        res.writableLength,
      );

      if (!canContinue) {
        await once(res, 'drain');
      }
    }

    console.log('Максимальный размер буффера:', maxWritableLength);
    console.log('Размер очереди записи ПОСЛЕ:', res.writableLength);
    console.log('Потребление памяти ПОСЛЕ:', process.memoryUsage());
  }

  res.end();
});

server.listen(3000, '127.0.0.1');
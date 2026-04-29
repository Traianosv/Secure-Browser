import { TorDownloader } from './core/routing/tor-downloader';

const downloader = new TorDownloader();
downloader.on('progress', (p) => console.log('Progress:', p));

async function run() {
  console.log('Testing downloader...');
  console.log('Download URL:', downloader['getDownloadUrl']()); // dirty access to private
  await downloader.downloadAndInstall();
  console.log('Done!');
}
run().catch(console.error);

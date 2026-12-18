import {test} from 'node:test';
import assert from 'node:assert/strict';
import {groupPhotos} from '../src/photoSources.js';
test('groups nested folders, excludes hidden files, photo libraries and other data',()=>{
  const files=['2026/冬季/1.JPG','2026/春季/1.JPG','2026/春季/2.HEIC','2026/notes.txt','2026/.thumb/a.png','2026/Photos.photoslibrary/originals/a.jpg'].map(webkitRelativePath=>({webkitRelativePath,name:webkitRelativePath.split('/').pop()}));
  const groups=groupPhotos(files);
  assert.deepEqual([...groups.keys()],['','2026/冬季','2026/春季']);
  assert.equal(groups.get('').length,3);
  assert.equal(groups.get('2026/春季')[1],files[2]);
});

import {loadModel} from './handModel.js';

// Only landmark coordinates are sent back. Release the frame's GPU storage
// immediately after inference, even if the underlying runtime throws.
try {
  const model = await loadModel();
  self.onmessage = ({data:{image,time}}) => {
    try {
      const {landmarks,worldLandmarks} = model.detectForVideo(image,time);
      self.postMessage({landmarks,worldLandmarks,time});
    } catch (error) {
      self.postMessage({error:error.message || 'Inference failed'});
    } finally { image.close(); }
  };
  self.postMessage({ready:true});
} catch (error) {
  self.postMessage({error:error.message || 'Model loading failed'});
}

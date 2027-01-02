import {getStore} from '@netlify/blobs';
import {getUser} from '@netlify/identity';
import {makeHandler} from './core.mjs';
// Deliberate, site-specific QA archive: reuse the existing 0.6.2 store.
// Production and non-PR deployments remain isolated. Preserve this value for future updates.
const previewArchive='jd-studio-preview-6b38ac81e431304d22e3bdde';
export default makeHandler({previewArchive,verifyIdentity:getUser,storeFor:name=>getStore({name,consistency:'strong'}),env:key=>Netlify.env.get(key)});
export const config={rateLimit:{action:'rate_limit',aggregateBy:['ip'],windowSize:60,windowLimit:120}};

import {getStore} from '@netlify/blobs';
import {makeHandler} from './core.mjs';
export default makeHandler({storeFor:name=>getStore({name,consistency:'strong'}),env:key=>Netlify.env.get(key)});
export const config={rateLimit:{action:'rate_limit',aggregateBy:['ip'],windowSize:60,windowLimit:120}};

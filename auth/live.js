const { Server } = require('socket.io');
const { pool } = require('../config/db');
const { requireUser } = require('./index');

module.exports = async function live(server) {
  const io = new Server(server);
  io.use(async (socket,next)=>{
    const req={get:()=> 'Bearer '+socket.handshake.auth.token};
    const denied=()=>next(new Error('Unauthorized'));
    try {
      await requireUser(req,{sendStatus:denied},()=>{
        socket.data.user=req.user;
        next();
      });
    } catch { denied(); }
  });
  io.on('connection',socket=>{
    const user=socket.data.user;
    socket.join(user.role==='customer'?'customer-'+user.id:'staff');
    const expiry=setTimeout(()=>socket.disconnect(true),900000);
    socket.on('disconnect',()=>clearTimeout(expiry));
  });
  const client=await pool.connect();
  client.on('error',()=>{console.error('Live feed unavailable');client.release(true);});
  client.on('notification',event=>io.to('staff').to('customer-'+event.payload).emit('change'));
  await client.query('LISTEN ticket_changed');
  return ()=>{io.disconnectSockets(true);client.release(true);};
};

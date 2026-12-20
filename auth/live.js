const { Server } = require('socket.io');
const { pool } = require('../config/db');
const { requireUser } = require('./index');

module.exports = async function live(server) {
  const io = new Server(server,{
    allowRequest:(req,done)=>done(null,require('./origins').accepts(req.headers.origin))
  });
  io.use(async (socket,next)=>{
    const req={get:()=> 'Bearer '+socket.handshake.auth.token};
    const denied=()=>next(new Error('Unauthorized'));
    try {
      await requireUser(req,{sendStatus:denied},()=>{
        socket.data.user=req.user;
        socket.data.sid=req.sid;
        socket.data.expiresAt=req.expiresAt;
        next();
      });
    } catch { denied(); }
  });
  io.on('connection',socket=>{
    const user=socket.data.user;
    socket.join('session-'+socket.data.sid);
    socket.join(user.role==='customer'?'customer-'+user.id:'staff');
    const expiry=setTimeout(()=>socket.disconnect(true),Math.max(0,socket.data.expiresAt-Date.now()));
    socket.on('disconnect',()=>clearTimeout(expiry));
  });
  let closed=false;
  let retry;
  let current;
  async function listen(){
    let client;
    let released=false;
    function drop(){
      if(released)return;
      released=true;
      client?.release(true);
      current=null;
      if(!closed){
        io.disconnectSockets(true);
        retry=setTimeout(listen,3000);
      }
    }
    try{
      client=await pool.connect();
      if(closed){drop();return;}
      current=drop;
      client.once('error',drop);
      client.on('notification',event=>{
        if(event.channel==='session_revoked') io.in('session-'+event.payload).disconnectSockets(true);
        if(event.channel==='ticket_changed') io.to('staff').to('customer-'+event.payload).emit('change');
      });
      await client.query('LISTEN ticket_changed; LISTEN session_revoked');
    }catch{
      console.error('Live feed unavailable');
      drop();
    }
  }
  await listen();
  return ()=>{closed=true;clearTimeout(retry);io.disconnectSockets(true);current?.();};
};

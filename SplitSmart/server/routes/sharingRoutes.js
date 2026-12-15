const router = require('express').Router();
const crypto = require('crypto');
const Group = require('../models/Group');
const User = require('../models/User');
const {calculateGroupBalancesHelper} = require('../controllers/settlementController');
const optimize = require('../algorithms/settlement');

const hash = code => crypto.createHash('sha256').update(code).digest('hex');
const fail = (res,message,status=400) => res.status(status).json({message});
const conflict = res => fail(res,'Group or payment changed. Refresh and try again.',409);
const handle = fn => async (req,res) => {
  res.set('Cache-Control','no-store');
  try { await fn(req,res); }
  catch (err) {
    if (err.name === 'CastError') return fail(res,'Invalid ID');
    console.error('Sharing error',err.name);
    fail(res,'Could not complete request',500);
  }
};

router.get('/upi',handle(async (req,res) => {
  const user = await User.findById(req.user._id).select('+upiId');
  res.json({upiId:user.upiId || ''});
}));
router.put('/upi',handle(async (req,res) => {
  const {upiId,password} = req.body;
  if (typeof upiId !== 'string' || upiId.length>100 ||
      (upiId && !/^[a-z0-9][a-z0-9._-]+@[a-z0-9]{2,}$/i.test(upiId)))
    return fail(res,'Enter a UPI ID like name@bank or leave blank to remove it.');
  const user = await User.findById(req.user._id).select('+password');
  if (typeof password !== 'string' || !await user.matchPassword(password))
    return fail(res,'Check your current password.',403);
  await User.updateOne({_id:user._id},{$set:{upiId}});
  res.json({upiId});
}));

router.post('/join',handle(async (req,res) => {
  const code = String(req.body.code || '').replace(/[-\s]/g,'').toUpperCase();
  if (!/^[A-F0-9]{24}$/.test(code)) return fail(res,'Check the invitation code.');
  const group = await Group.findOneAndUpdate(
    {inviteHash:hash(code),inviteExpires:{$gt:new Date()}},
    {$addToSet:{members:req.user._id},$inc:{__v:1}}, {new:true});
  if (!group) return fail(res,'Invite expired, revoked or invalid.',404);
  res.json({id:group._id});
}));
router.route('/:id/invite').all(handle(async (req,res) => {
  const filter = {_id:req.params.id,createdBy:req.user._id};
  let code, group;
  if (req.method==='POST') {
    code = crypto.randomBytes(12).toString('hex').toUpperCase();
    group = await Group.findOneAndUpdate(filter,{$set:{
      inviteHash:hash(code),inviteExpires:new Date(Date.now()+86400000)
    }},{new:true}).select('+inviteExpires');
  } else if (req.method==='DELETE') {
    group = await Group.findOneAndUpdate(filter,{$unset:{inviteHash:1,inviteExpires:1}},{new:true});
  } else if (req.method==='GET') {
    group = await Group.findOne(filter).select('+inviteExpires');
  } else return fail(res,'Method not allowed',405);
  if (!group) return fail(res,'Only the creator can manage invitations.',403);
  res.json({code:code?.match(/.{4}/g).join('-'),expires:group.inviteExpires>Date.now()?group.inviteExpires:null});
}));

async function memberGroup(req) {
  return Group.findOne({_id:req.params.id,members:req.user._id}).select('+payments');
}
async function plan(group,me) {
  const members = await User.find({_id:{$in:group.members}}).select('guestGroup +upiId');
  const users = new Map(members.map(u=>[String(u._id),u]));
  return optimize(await calculateGroupBalancesHelper(group._id)).map(tx=>{
    const recipient = users.get(tx.to);
    const guest = !!users.get(tx.from)?.guestGroup;
    const canRecord = !recipient?.guestGroup && (guest ? me===tx.to : me===tx.from);
    return {...tx,guest,canRecord,offline:!!recipient?.guestGroup,
      upi:canRecord ? recipient?.upiId : undefined};
  });
}
router.get('/:id/payments',handle(async (req,res)=>{
  const group = await memberGroup(req);
  if (!group) return fail(res,'Members only',403);
  res.json({transactions:await plan(group,String(req.user._id)),history:group.payments});
}));
router.post('/:id/payments',handle(async (req,res)=>{
  const group = await memberGroup(req);
  if (!group) return fail(res,'Members only',403);
  const tx = (await plan(group,String(req.user._id))).find(t=>
    t.from===req.body.from && t.to===req.body.to && t.amount===req.body.amount);
  if (!tx || group.payments.some(p=>p.state==='pending' && p.from===tx.from && p.to===tx.to))
    return conflict(res);
  if (!tx.canRecord || tx.guest!==req.body.guest) return fail(res,'Action unavailable',403);
  const {from,to,fromName,toName,amount,guest} = tx;
  const payment = {from,to,fromName,toName,paise:Math.round(amount*100),
    guestReceipt:guest,state:guest?'confirmed':'pending'};
  const result = await Group.updateOne({_id:group._id,__v:group.__v},
    {$push:{payments:payment},$inc:{__v:1}});
  if (!result.modifiedCount) return conflict(res);
  res.status(201).json({state:payment.state});
}));
router.patch('/:id/payments/:pid',handle(async (req,res)=>{
  const {state} = req.body;
  if (!['confirmed','rejected','cancelled'].includes(state)) return fail(res,'Invalid action');
  const actor = state==='cancelled'?'from':'to';
  const result = await Group.updateOne({
    _id:req.params.id,members:req.user._id,
    payments:{$elemMatch:{_id:req.params.pid,state:'pending',[actor]:String(req.user._id)}}
  },{$set:{'payments.$.state':state},$inc:{__v:1}});
  if (!result.modifiedCount) return conflict(res);
  res.json({state});
}));
module.exports = router;

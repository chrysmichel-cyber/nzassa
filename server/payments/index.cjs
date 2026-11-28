/* Fournisseurs de paiement, derrière une interface unique :
     id, simulated(bool), createCheckout({uid,plan,amountXof,ref}) -> Promise<{paymentId,status,url?}>, confirm(paymentId) -> Promise<{status}>
   « none »    : aucun paiement possible (par défaut). Le jeu le dit clairement, il ne fait JAMAIS semblant d'encaisser.
   « sandbox » : simulation pour la démonstration ET les tests : aucun argent n'est échangé ; l'interface l'affiche « DÉMO ».
   Un vrai fournisseur (Wave, Orange Money, MTN MoMo, CinetPay…) s'ajoute en écrivant un module qui respecte cette interface ; la confirmation
   d'un vrai paiement doit venir d'un rappel serveur à serveur signé (webhook), JAMAIS d'un appel du navigateur. Non implémenté ici. */
'use strict';
const crypto=require('node:crypto');
function none(){return {id:'none',simulated:false,enabled:false,
 async createCheckout(){const e=new Error('Le paiement en ligne n’est pas encore activé sur ce serveur.');e.status=503;e.code='payments_unavailable';throw e},
 async confirm(){const e=new Error('Paiement indisponible.');e.status=503;e.code='payments_unavailable';throw e}}}
function sandbox(){const pending=new Map();
 return {id:'sandbox',simulated:true,enabled:true,
  async createCheckout(o){const id='sbx_'+crypto.randomBytes(9).toString('base64url');pending.set(id,{uid:o.uid,plan:o.plan,amountXof:o.amountXof});if(pending.size>500)pending.delete(pending.keys().next().value);return {paymentId:id,status:'pending',simulated:true}},
  async confirm(id){const p=pending.get(id);if(!p){const e=new Error('Paiement introuvable.');e.status=404;e.code='no_payment';throw e}pending.delete(id);return {status:'paid',simulated:true,uid:p.uid,plan:p.plan,amountXof:p.amountXof}}}}
function create(name){return name==='sandbox'?sandbox():none()}
module.exports={create,none,sandbox};

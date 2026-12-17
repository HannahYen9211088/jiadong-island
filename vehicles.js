'use strict';

// Shared local coordinates: the front is +X, and the tyres rest on Y = 0.
function drawVillageRide(kit, ride, step, bikeColor) {
  const {ball, box, rod, tube, ring, group} = kit;
  const tyre = '#453735', leather = '#764330', cream = '#fff1c9', metal = '#b5b6a7';
  const sides = [-1, 1];
  const axle = (x,y,z,r,width,color) =>
    group(x,y,z,Math.PI/2,0,0,1,()=>tube(0,0,0,r,width,color));

  if (ride === 'truck') {
    const yellow = '#ffbd32', ochre = '#db7e21', gold = '#ffda65', glass = '#518488';
    box(0,8.7,0,52,4.3,16,leather,.32);
    for (const side of sides) {
      for (const x of [-16,17]) {
        axle(x,5.65,side*8.25,5.65,4.4,tyre);
        axle(x,5.65,side*10.52,3.45,.56,metal);
        axle(x,5.65,side*10.87,1.85,.5,cream);
        axle(x,5.65,side*11.18,.85,.32,leather);
      }
    }
    // Compactor and raised rear hopper.
    box(-9,21.7,0,32,22,20,ochre,.44);
    box(-9.3,32.4,0,31.8,3,19.8,gold,.3);
    box(-9,34,0,26,1.6,15,yellow);
    group(-25,21.4,0,0,0,.16,1,()=>{
      box(0,0,0,6,21,19.7,yellow,.42);
      box(-3,1,0,1,11,15,leather);
      box(-3.4,-6.1,0,2.4,2.5,18,ochre);
    });
    // Cab has a continuous band of blue-green glass under a cream roof.
    box(17.5,14,0,18.7,11,18.7,yellow,.4);
    box(17.2,22,0,17,9,17.8,glass,.35);
    box(16.9,27,0,19.3,2.4,19.4,gold,.38);
    box(27.4,9.3,0,2.3,3,20,cream,.25);
    box(26.9,13.4,0,1.1,5,9,leather);
    for (const y of [12.4,14.3]) box(27.52,y,0,.44,.55,8,metal);
    tube(16,28.6,0,2.25,1,leather);
    ball(16,29.6,0,1.94,1.8,1.94,'#fa6731');
    for (const side of sides) {
      box(9.2,22,side*8.72,2.4,9.4,1.3,yellow);
      box(25.1,22,side*8.48,1.3,9.4,1.4,yellow);
      box(14.6,22,side*8.9,.74,8.6,.65,cream);
      box(13.6,16.1,side*9.5,3.2,.9,.66,leather);
      rod([22,24,side*8.6],[24,24,side*11.7],.48,tyre);
      box(24,22.6,side*11.7,1.8,4,1.6,tyre);
      ball(26.9,13.3,side*6.9,.96,1.85,1.66,cream,.18);
      box(-28,13.2,side*7.35,2,2.8,2.4,'#da4931');
      box(-9,21.4,side*10,29.4,17.3,.68,yellow);
      box(-9,13.6,side*10.45,29.4,1.14,.5,cream);
      for (const x of [-23.5,5.6]) box(x,21.8,side*10.3,1.5,21,1.1,gold);
      // An enamel recycling medallion, legible from both sides of the road.
      axle(-9,22,side*10.43,7,.65,cream);
      axle(-9,22,side*10.8,6.16,.26,'#438369');
      for (let i=0; i<3; i++) {
        group(-9,22,side*11,0,0,i*Math.PI*2/3,1,()=>{
          rod([-3.95,-2.6,0],[2.19,-2.6,0],.72,cream);
          rod([1.16,-1.24,0],[3.43,-2.6,0],.68,cream);
          rod([1.16,-3.96,0],[3.43,-2.6,0],.68,cream);
        });
      }
    }
    return;
  }

  const bike = ride === 'bike';
  const paint = bike ? (bikeColor || '#d65539') : '#50af96';
  for (const x of [-14,14]) {
    ring(x,6.5,0,bike ? 5.6 : 4.55,bike ? .9 : 1.95,tyre);
    if (bike) {
      ring(x,6.5,0,4.6,.43,cream);
      for (let i=0; i<4; i++) {
        const a = i*Math.PI/4 + step*.22;
        const u = 4.6*Math.cos(a), v = 4.6*Math.sin(a);
        rod([x-u,6.5-v,0],[x+u,6.5+v,0],.18,metal);
      }
    } else {
      axle(x,6.5,0,3.56,3.25,cream);
      axle(x,6.5,0,2.28,3.7,metal);
    }
    axle(x,6.5,0,1.12,bike?3.34:4.1,leather);
    for (const side of sides) {
      rod([x,6.5,side*1.62],[x<0?-3:10.6,16.3,side*.72],bike ? .67 : 1.12,paint);
    }
  }
  rod([10.6,16.3,0],[10,25,0],.91,metal);
  rod([10,25,-6],[10,25,6],.68,metal);
  for (const side of sides) rod([10,25,4*side],[10,25,6.94*side],1.02,leather);
  if (bike) {
    rod([-3,18,0],[0,9,0],1.05,paint);
    rod([-14,6.5,0],[0,9,0],.85,paint);
    rod([0,9,0],[10.6,16.3,0],1.16,paint);
    rod([-2.6,15.3,0],[10.6,18.4,0],.78,paint);
    ball(-3,17.87,0,4,1.13,2.7,leather,.28);
    axle(0,9,0,2.24,2.3,cream);
    axle(0,9,0,.76,7,leather);
    for (const side of sides) {
      const y = 9+side*2*step;
      rod([0,9,side*3.5],[0,y,side*4],.45,metal);
      box(0,y,side*4,2.9,.83,2.2,leather);
    }
    // Woven market basket with a few fresh oranges.
    rod([10.4,19.2,0],[15,18.5,0],.7,leather);
    box(15.72,19,0,6.6,5.7,9,'#d7924b',.29);
    for (const y of [17.5,19,21.6]) box(15.72,y,0,7.26,.75,9.8,'#f9cc7c');
    for (const z of [-2.48,1.02]) ball(16.4,22,z,1.75,1.69,1.73,'#f78a22');
    ball(14.8,22.8,2.63,1.7,.67,1.17,'#759641');
    return;
  }

  box(.1,8.1,0,22.8,1.8,10.7,paint,.3);
  box(2.6,9.1,0,10.1,.56,9.8,leather);
  ball(-9.7,12.75,0,10.86,5.5,5.94,paint,.42);
  box(-6.5,16.32,0,14.2,2,9.7,cream);
  box(-6.7,17.87,0,14.3,2.26,9.5,leather,.26);
  ball(-19.6,13.95,0,1.06,1.43,2.2,'#de4028');
  for (const side of sides) {
    ball(-10,13.2,side*5.85,5.5,.51,.4,cream);
    rod([10,25,4.3*side],[9.9,29,7.5*side],.31,metal);
    ball(9.9,29,7.5*side,.65,1.53,1.35,cream,.21);
  }
  group(10.5,15.8,0,0,0,-.17,1,()=>{
    box(0,0,0,3.5,14.7,10.9,paint,.3);
    box(1.68,2.1,0,1,9.2,2.5,cream);
  });
  ball(14,12.42,0,6.23,2.3,3.18,paint,.22);
  ball(10.8,24.1,0,3.96,3.18,3.52,paint,.28);
  ball(13.78,24.3,0,1.8,2.35,2.32,cream,.24);
}

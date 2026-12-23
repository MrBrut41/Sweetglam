// Borra de este celular la sesión y los carritos que guardó la app en la dirección antigua, que comparte
// dominio con la página del QR. No toca nada de Supabase ni lo que guarde la página del QR.
for (const k of Object.keys(localStorage)) if (k.startsWith('sb-vdzohjiewkknmzjpilhf-') || k.startsWith('carros-')) localStorage.removeItem(k);

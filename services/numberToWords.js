/**
 * Convierte un numero a texto en español (Guatemala)
 * Ej: 44995.00 → "CUARENTA Y CUATRO MIL NOVECIENTOS NOVENTA Y CINCO EXACTOS"
 */

const UNIDADES = ['', 'UN', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE'];
const ESPECIALES = ['DIEZ', 'ONCE', 'DOCE', 'TRECE', 'CATORCE', 'QUINCE', 'DIECISEIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE'];
const DECENAS = ['', 'DIEZ', 'VEINTE', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA'];
const CENTENAS = ['', 'CIENTO', 'DOSCIENTOS', 'TRESCIENTOS', 'CUATROCIENTOS', 'QUINIENTOS', 'SEISCIENTOS', 'SETECIENTOS', 'OCHOCIENTOS', 'NOVECIENTOS'];

function convertGroup(n) {
    if (n === 0) return '';
    if (n === 100) return 'CIEN';

    let result = '';
    const centena = Math.floor(n / 100);
    const resto = n % 100;

    if (centena > 0) result += CENTENAS[centena];

    if (resto > 0) {
        if (result) result += ' ';
        if (resto < 10) {
            result += UNIDADES[resto];
        } else if (resto < 20) {
            result += ESPECIALES[resto - 10];
        } else {
            const decena = Math.floor(resto / 10);
            const unidad = resto % 10;
            if (decena === 2 && unidad > 0) {
                result += 'VEINTI' + UNIDADES[unidad];
            } else {
                result += DECENAS[decena];
                if (unidad > 0) result += ' Y ' + UNIDADES[unidad];
            }
        }
    }
    return result;
}

function numberToWords(num) {
    const entero = Math.floor(Math.abs(num));
    const decimales = Math.round((Math.abs(num) - entero) * 100);

    if (entero === 0) {
        return decimales === 0 ? 'CERO EXACTOS' : `CERO CON ${decimales}/100`;
    }

    let result = '';
    const millones = Math.floor(entero / 1000000);
    const miles = Math.floor((entero % 1000000) / 1000);
    const unidades = entero % 1000;

    if (millones > 0) {
        if (millones === 1) {
            result += 'UN MILLON';
        } else {
            result += convertGroup(millones) + ' MILLONES';
        }
    }

    if (miles > 0) {
        if (result) result += ' ';
        if (miles === 1) {
            result += 'MIL';
        } else {
            result += convertGroup(miles) + ' MIL';
        }
    }

    if (unidades > 0) {
        if (result) result += ' ';
        result += convertGroup(unidades);
    }

    if (decimales === 0) {
        result += ' EXACTOS';
    } else {
        result += ` CON ${decimales}/100`;
    }

    return result;
}

module.exports = { numberToWords };

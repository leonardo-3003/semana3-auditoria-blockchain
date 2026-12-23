// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @notice Remediación de la bóveda del caso, sin proxy ni migración de fondos.
contract BovedaSegura is AccessControl, Pausable, ReentrancyGuard {
    bytes32 public constant PAUSADOR = keccak256("PAUSADOR");
    mapping(address => uint256) public saldos;
    uint256 public totalObligaciones;
    error DireccionInvalida();
    error RolesNoSeparados();
    error CantidadCero();
    error SinSaldo();
    error TransferenciaFallida();
    event Deposito(address indexed cuenta, uint256 cantidad);
    event Retiro(address indexed cuenta, uint256 cantidad);

    /// @notice Asigna inicialmente la administración de roles y la facultad de pausa a cuentas distintas.
    /// @dev El rol PAUSADOR no recibe permisos administrativos; la administración conserva la capacidad de gestionar roles.

    constructor(address administrador, address seguridad) {
        if (administrador == address(0) || seguridad == address(0)) revert DireccionInvalida();
        if (administrador == seguridad) revert RolesNoSeparados();
        _grantRole(DEFAULT_ADMIN_ROLE, administrador);
        _grantRole(PAUSADOR, seguridad);
    }

    /// @dev T1 valida el importe y registra la obligación respaldada por ETH local.
    function depositar() external payable whenNotPaused {
        if (msg.value == 0) revert CantidadCero();
        saldos[msg.sender] += msg.value;
        totalObligaciones += msg.value;
        emit Deposito(msg.sender, msg.value);
    }

    /// @dev T2 consume el saldo antes de interactuar y comprueba la llamada.
    /// nonReentrant es una segunda defensa y ya forma parte de la interfaz inicial.
    function retirarTodo() external nonReentrant whenNotPaused {
        uint256 cantidad = saldos[msg.sender];
        if (cantidad == 0) revert SinSaldo();
        saldos[msg.sender] = 0;
        totalObligaciones -= cantidad;
        (bool ok, ) = payable(msg.sender).call{value: cantidad}("");
        if (!ok) revert TransferenciaFallida();
        emit Retiro(msg.sender, cantidad);
    }

    /// @dev T3 aplica la misma autorización a pausa y reanudación.
    function _comprobarPausador() internal view {
        _checkRole(PAUSADOR);
    }

    function pausar() external { _comprobarPausador(); _pause(); }
    function reanudar() external { _comprobarPausador(); _unpause(); }
}

using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SmartPantry.Migrations
{
    /// <inheritdoc />
    public partial class Add_RegistroLlamadaExterna : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "AppRegistrosLlamadasExternas",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    TipoOperacion = table.Column<int>(type: "int", nullable: false),
                    DuracionMs = table.Column<long>(type: "bigint", nullable: false),
                    CodigoHttp = table.Column<int>(type: "int", nullable: false),
                    EsExitosa = table.Column<bool>(type: "bit", nullable: false),
                    FechaUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    CreationTime = table.Column<DateTime>(type: "datetime2", nullable: false),
                    CreatorId = table.Column<Guid>(type: "uniqueidentifier", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AppRegistrosLlamadasExternas", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_AppRegistrosLlamadasExternas_FechaUtc",
                table: "AppRegistrosLlamadasExternas",
                column: "FechaUtc");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "AppRegistrosLlamadasExternas");
        }
    }
}

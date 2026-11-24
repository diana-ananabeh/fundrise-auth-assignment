using FundRise.Core.Security;

namespace FundRise.Infra.Security;

// Passwords are hashed with BCrypt: one-way, with a built-in salt. They can be checked, never read back.
public class BcryptPasswordHasher : IPasswordHasher
{
    public string Hash(string password) => BCrypt.Net.BCrypt.HashPassword(password);

    public bool Verify(string password, string hash) => BCrypt.Net.BCrypt.Verify(password, hash);
}
